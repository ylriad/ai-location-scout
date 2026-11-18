"""
Замеры производительности AI Location Scout (практическая работа № 7).

Запуск из корня проекта (виртуальное окружение активно):

    python perf/benchmark.py --label before        # замеры текущей версии
    python perf/benchmark.py --label after         # после оптимизации
    python perf/benchmark.py --compare before after

Дополнительно:
    --online      только поисковые операции O4, O5 с реальными обращениями
                  к Krisha.kz / 2GIS / hh.ru (время ответа для пользователя)
                  (по умолчанию автономный режим: внешние запросы сразу завершаются
                  ошибкой соединения, ключи сброшены,
                  результаты воспроизводимы и не зависят от внешних сайтов)
    --profile     профиль cProfile коммерческого поиска (топ-15 функций)
    --repeats N   число повторных измерений (по умолчанию 5)

Используются только стандартные средства Python: time.perf_counter (время),
time.process_time (процессорное время), tracemalloc (пиковое выделение памяти).
Если установлен psutil, дополнительно выводится рабочий набор процесса (RSS);
если установлен matplotlib, строится график масштабируемости.

Все операции выполняются на отдельной временной базе данных, рабочая база
data/location_scout.db не изменяется.
"""

from __future__ import annotations

import argparse
import asyncio
import cProfile
import io
import json
import os
import platform
import pstats
import statistics
import subprocess
import sys
import tempfile
import time
import tracemalloc
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESULTS_DIR = ROOT / "perf" / "results"

try:
    import psutil  # необязательно
except ImportError:  # pragma: no cover
    psutil = None


# ── Подготовка среды ─────────────────────────────────────────────────────────

def prepare_env(online: bool, db_path: Path) -> None:
    """Временная БД и (по умолчанию) автономный режим. Вызывается до импорта app.*"""
    os.environ["DB_PATH"] = str(db_path)
    os.environ.setdefault("LOG_LEVEL", "CRITICAL")
    if not online:
        for var in ("TWOGIS_API_KEY", "ANTHROPIC_API_KEY", "APIFY_API_TOKEN", "HH_APP_TOKEN"):
            os.environ[var] = ""
        # Недоступная сеть: любой внешний запрос сразу завершается ошибкой
        # соединения (одинаково на Windows и Linux, без ожидания таймаута ОС).
        import httpx

        async def _offline_send(self, request, *args, **kwargs):
            raise httpx.ConnectError("offline benchmark mode", request=request)

        httpx.AsyncClient.send = _offline_send
    sys.path.insert(0, str(ROOT))
    import logging
    logging.disable(logging.CRITICAL)   # журнал не должен влиять на время


def environment_info() -> dict:
    info = {
        "os": f"{platform.system()} {platform.release()} ({platform.version()})",
        "python": platform.python_version(),
        "cpu": platform.processor() or platform.machine(),
        "logical_cpus": os.cpu_count(),
    }
    if psutil:
        info["ram_gb"] = round(psutil.virtual_memory().total / 2**30, 1)
        info["physical_cpus"] = psutil.cpu_count(logical=False)
    try:
        info["git_commit"] = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT,
                                            capture_output=True, text=True).stdout.strip()
    except OSError:
        info["git_commit"] = "?"
    for pkg in ("fastapi", "pydantic", "httpx", "bcrypt"):
        try:
            mod = __import__(pkg)
            info[pkg] = getattr(mod, "__version__", "?")
        except ImportError:
            info[pkg] = "не установлен"
    import sqlite3
    info["sqlite"] = sqlite3.sqlite_version
    return info


def rss_mb() -> float | None:
    return round(psutil.Process().memory_info().rss / 2**20, 1) if psutil else None


# ── Измерение одной операции ─────────────────────────────────────────────────

def measure(fn, repeats: int, warmup: bool = True) -> dict:
    """
    fn – функция без аргументов (синхронная). Первый запуск измеряется отдельно
    (импорт модулей, создание таблиц, кэши), затем `repeats` повторных измерений.

    * Время и процессорное время измеряются без tracemalloc: трассировка памяти
      сама замедляет код и искажала бы результат.
    * Быстрые операции (короче 5 мс) выполняются сериями по `batch` вызовов,
      в таблицу записывается среднее время одного вызова в серии.
    * Пик выделенной памяти определяется отдельным прогоном с tracemalloc.
    """
    res = {"first_ms": None, "runs_ms": [], "cpu_pct": [], "batch": 1}
    t0 = time.perf_counter()
    fn()
    first = time.perf_counter() - t0
    if warmup:
        res["first_ms"] = round(first * 1000, 3)
    batch = 1 if first > 0.005 else 100
    res["batch"] = batch

    rss_before = rss_mb()
    for _ in range(repeats):
        c0, t0 = time.process_time(), time.perf_counter()
        for _ in range(batch):
            fn()
        wall, cpu = time.perf_counter() - t0, time.process_time() - c0
        res["runs_ms"].append(round(wall / batch * 1000, 3))
        res["cpu_pct"].append(round(min(100.0, cpu / wall * 100) if wall > 0 else 0.0, 1))
    res["rss_before_mb"], res["rss_after_mb"] = rss_before, rss_mb()

    tracemalloc.start()
    fn()
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    res["max_peak_mb"] = round(peak / 2**20, 3)

    res["mean_ms"] = round(statistics.mean(res["runs_ms"]), 3)
    res["median_ms"] = round(statistics.median(res["runs_ms"]), 3)
    res["stdev_ms"] = round(statistics.stdev(res["runs_ms"]), 3) if repeats > 1 else 0.0
    res["mean_cpu_pct"] = round(statistics.mean(res["cpu_pct"]), 1)
    return res


def run_async(coro_factory):
    """Каждый вызов – новый цикл событий, как отдельный запрос."""
    return lambda: asyncio.run(coro_factory())


# ── Операции ─────────────────────────────────────────────────────────────────

def op_startup(repeats: int) -> dict | None:
    """Время импорта приложения (создание FastAPI-приложения) в отдельном процессе."""
    code = ("import time; t=time.perf_counter(); import app.main; "
            "print((time.perf_counter()-t)*1000)")
    runs = []
    for _ in range(repeats + 1):
        p = subprocess.run([sys.executable, "-c", code], cwd=ROOT, capture_output=True, text=True,
                           env={**os.environ, "PYTHONPATH": str(ROOT)})
        if p.returncode != 0:
            return {"error": p.stderr.strip().splitlines()[-1] if p.stderr else "ошибка запуска"}
        runs.append(round(float(p.stdout.strip().splitlines()[-1]), 2))
    first, rest = runs[0], runs[1:]
    return {"first_ms": first, "runs_ms": rest, "mean_ms": round(statistics.mean(rest), 2),
            "median_ms": round(statistics.median(rest), 2),
            "stdev_ms": round(statistics.stdev(rest), 2) if len(rest) > 1 else 0.0,
            "mean_cpu_pct": None, "max_peak_mb": None}


def build_operations(repeats: int, only_search: bool = False) -> dict:
    from app.db import get_db_connection, hash_password, verify_password, get_search_count
    from app.db import add_user_favorite, get_user_favorites
    from app.agent.agent import LocationScoutAgent
    from app.agent.personal_agent import PersonalScoutAgent
    from app.models.schemas import ScoutRequest, PersonalScoutRequest

    # тестовые данные: пользователь с 50 избранными локациями, 100 записей журнала
    conn = get_db_connection()
    cur = conn.execute("INSERT INTO users (name, phone_number, email, password_hash, consent) "
                       "VALUES ('Bench', '+70000000000', 'bench@example.com', 'x', 1)")
    uid = cur.lastrowid
    conn.executemany("INSERT INTO search_logs (ip_address, cookie_id) VALUES (?, ?)",
                     [(f"10.0.{i // 250}.{i % 250}", f"visitor-{i}") for i in range(100)])
    conn.commit()
    conn.close()
    sample = {"id": "loc", "name": "Тестовая локация", "final_score": 72.5, "lat": 43.25, "lng": 76.94,
              "address": "Алматы, пр. Абая 1", "score_explanation": "x" * 300}
    for i in range(50):
        add_user_favorite(uid, f"loc-{i}", {**sample, "id": f"loc-{i}"})

    ops = {}
    if only_search:
        # с внешними сервисами: только поиски, без серий вызовов и одновременных запросов
        ops["O4 Коммерческий поиск, N=3"] = measure(
            run_async(lambda: LocationScoutAgent(top_n=3).run(ScoutRequest(top_n=3))), repeats)
        ops["O5 Поиск жилья, N=3"] = measure(
            run_async(lambda: PersonalScoutAgent(top_n=3).run(PersonalScoutRequest(top_n=3))), repeats)
        return ops

    pwd_hash = hash_password("secret123")
    ops["O1 Запуск приложения"] = op_startup(repeats)
    ops["O2 Регистрация (хэш bcrypt)"] = measure(lambda: hash_password("secret123"), repeats)
    ops["O3 Вход (проверка пароля)"] = measure(lambda: verify_password("secret123", pwd_hash), repeats)
    ops["O4 Коммерческий поиск, N=3"] = measure(
        run_async(lambda: LocationScoutAgent(top_n=3).run(ScoutRequest(top_n=3))), repeats)
    ops["O5 Поиск жилья, N=3"] = measure(
        run_async(lambda: PersonalScoutAgent(top_n=3).run(PersonalScoutRequest(top_n=3))), repeats)
    ops["O6 Проверка демо-лимита"] = measure(lambda: get_search_count("10.9.9.9", "nobody"), repeats)
    ops["O7 Чтение избранного (50 записей)"] = measure(lambda: get_user_favorites(uid), repeats)
    return ops


# ── Масштабируемость ─────────────────────────────────────────────────────────

def scale_search_logs(levels, repeats: int) -> list[dict]:
    """Время проверки демо-лимита в зависимости от числа записей в журнале search_logs."""
    from app.db import get_db_connection, get_search_count, DB_PATH
    out = []
    with closing(get_db_connection()) as c:
        current = c.execute("SELECT COUNT(*) FROM search_logs").fetchone()[0]
    for target in levels:
        conn = get_db_connection()
        conn.executemany("INSERT INTO search_logs (ip_address, cookie_id) VALUES (?, ?)",
                         [(f"10.{i // 62500 % 250}.{i // 250 % 250}.{i % 250}", f"visitor-{i}")
                          for i in range(current, target)])
        conn.commit()
        conn.close()
        current = target
        m = measure(lambda: get_search_count("10.9.9.9", "nobody"), repeats)
        m.update(level=target, db_size_mb=round(Path(DB_PATH).stat().st_size / 2**20, 2))
        out.append(m)
    return out


def scale_concurrency(levels, repeats: int) -> list[dict]:
    """Время выполнения K одновременных коммерческих поисков в одном процессе (NFR-01)."""
    from app.agent.agent import LocationScoutAgent
    from app.models.schemas import ScoutRequest

    async def batch(k):
        return await asyncio.gather(*[LocationScoutAgent(top_n=3).run(ScoutRequest(top_n=3)) for _ in range(k)])

    out = []
    for k in levels:
        m = measure(run_async(lambda k=k: batch(k)), repeats)
        m.update(level=k, per_request_ms=round(m["mean_ms"] / k, 2))
        out.append(m)
    return out


def profile_search() -> str:
    from app.agent.agent import LocationScoutAgent
    from app.models.schemas import ScoutRequest
    pr = cProfile.Profile()
    pr.enable()
    asyncio.run(LocationScoutAgent(top_n=3).run(ScoutRequest(top_n=3)))
    pr.disable()
    buf = io.StringIO()
    pstats.Stats(pr, stream=buf).sort_stats("cumulative").print_stats(15)
    return buf.getvalue()


# ── Вывод ────────────────────────────────────────────────────────────────────

def fmt(v):
    if v is None:
        return "—"
    if isinstance(v, float):
        return (f"{v:.3f}" if abs(v) < 1 else f"{v:.2f}" if abs(v) < 100 else f"{v:.1f}").replace(".", ",")
    return str(v)


def print_report(data: dict) -> None:
    env = data["environment"]
    print("\n=== Среда измерений ===")
    for k, v in env.items():
        print(f"  {k}: {v}")
    print(f"  режим: {'с внешними сервисами' if data['online'] else 'автономный (сеть отключена)'}")
    print(f"  повторов: {data['repeats']}")

    print("\n=== Таблица: время выполнения операций, мс ===")
    print("(для операций короче 5 мс каждое измерение – среднее по серии из 100 вызовов)")
    n = data["repeats"]
    print("| Операция | Первый запуск | " + " | ".join(f"Изм. {i + 1}" for i in range(n)) + " | Среднее | Ст. откл. |")
    for name, m in data["operations"].items():
        if not m or "error" in m:
            print(f"| {name} | не выполнено: {m and m.get('error')} |")
            continue
        print(f"| {name} | {fmt(m['first_ms'])} | " + " | ".join(fmt(x) for x in m["runs_ms"])
              + f" | {fmt(m['mean_ms'])} | {fmt(m['stdev_ms'])} |")

    print("\n=== Таблица: использование ресурсов ===")
    print("| Операция | Пик выделенной памяти, МБ (tracemalloc) | Загрузка ЦП, % | RSS до/после, МБ |")
    for name, m in data["operations"].items():
        if not m or "error" in m or m.get("max_peak_mb") is None:
            continue
        rss = f"{fmt(m.get('rss_before_mb'))} / {fmt(m.get('rss_after_mb'))}"
        print(f"| {name} | {fmt(m['max_peak_mb'])} | {fmt(m['mean_cpu_pct'])} | {rss} |")

    print("\n=== Таблица: масштабируемость – записей в журнале search_logs ===")
    print("| Уровень | Записей | Среднее время, мс | Пик памяти, МБ | Размер БД, МБ |")
    for i, m in enumerate(data["scale_logs"], 1):
        print(f"| {i} | {m['level']} | {fmt(m['mean_ms'])} | {fmt(m['max_peak_mb'])} | {fmt(m['db_size_mb'])} |")

    print("\n=== Таблица: одновременные коммерческие поиски ===")
    print("| Уровень | Одновременных поисков | Общее время, мс | На один поиск, мс | Пик памяти, МБ | ЦП, % |")
    for i, m in enumerate(data["scale_concurrency"], 1):
        print(f"| {i} | {m['level']} | {fmt(m['mean_ms'])} | {fmt(m['per_request_ms'])} | "
              f"{fmt(m['max_peak_mb'])} | {fmt(m['mean_cpu_pct'])} |")
    if data.get("profile"):
        print("\n=== cProfile: коммерческий поиск ===\n" + data["profile"])


def plot(data: dict, label: str) -> None:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        print("matplotlib не установлен – график не построен (pip install matplotlib)")
        return
    xs = [m["level"] for m in data["scale_logs"]]
    ys = [m["mean_ms"] for m in data["scale_logs"]]
    fig, ax = plt.subplots(figsize=(6.4, 3.8), dpi=150)
    ax.plot(xs, ys, marker="o", color="#2a6fdb")
    for x, y in zip(xs, ys):
        ax.annotate(fmt(y), (x, y), textcoords="offset points", xytext=(0, 7), ha="center", fontsize=8)
    ax.set_xscale("log")
    ax.set_xticks(xs, [f"{x:,}".replace(",", " ") for x in xs])
    ax.set_xlabel("Количество записей в журнале search_logs")
    ax.set_ylabel("Время проверки демо-лимита, мс")
    ax.grid(alpha=0.3)
    fig.tight_layout()
    out = RESULTS_DIR / f"scale_{label}.png"
    fig.savefig(out)
    print(f"График сохранён: {out}")


def plot_compare(da: dict, db: dict, a: str, b: str) -> None:
    """Рисунок для пояснительной записки: зависимость времени от числа записей до и после."""
    if not (da.get("scale_logs") and db.get("scale_logs")):
        return
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        print("matplotlib не установлен – график не построен (pip install matplotlib)")
        return
    fig, ax = plt.subplots(figsize=(6.4, 3.8), dpi=150)
    for d, name, color, marker, dy in ((da, "до оптимизации", "#c0392b", "o", 7),
                                       (db, "после оптимизации", "#2a6fdb", "s", -14)):
        xs = [m["level"] for m in d["scale_logs"]]
        ys = [m["mean_ms"] for m in d["scale_logs"]]
        ax.plot(xs, ys, marker=marker, color=color, label=name)
        for x, y in zip(xs, ys):
            ax.annotate(fmt(y), (x, y), textcoords="offset points", xytext=(0, dy), ha="center",
                        fontsize=8, color=color)
    xs = [m["level"] for m in da["scale_logs"]]
    ax.set_xscale("log")
    ax.set_xticks(xs, [f"{x:,}".replace(",", " ") for x in xs])
    ax.set_xlabel("Количество записей в журнале search_logs")
    ax.set_ylabel("Время проверки демо-лимита, мс")
    ax.grid(alpha=0.3)
    ax.margins(y=0.12)
    ax.legend()
    fig.tight_layout()
    out = RESULTS_DIR / f"scale_{a}_vs_{b}.png"
    fig.savefig(out)
    print(f"График сохранён: {out}")


def compare(a: str, b: str) -> None:
    da = json.loads((RESULTS_DIR / f"{a}.json").read_text(encoding="utf-8"))
    db = json.loads((RESULTS_DIR / f"{b}.json").read_text(encoding="utf-8"))
    print(f"\n=== Сравнение: {a} → {b} (среднее время, мс) ===")
    print("| Операция | До оптимизации | После оптимизации | Изменение |")

    def row(name, x, y):
        if x and y:
            print(f"| {name} | {fmt(x)} | {fmt(y)} | {fmt(round((y - x) / x * 100, 1))} % |")

    for name in da["operations"]:
        x, y = (da["operations"][name] or {}).get("mean_ms"), (db["operations"].get(name) or {}).get("mean_ms")
        row(name, x, y)
    for ma, mb in zip(da["scale_logs"], db["scale_logs"]):
        row(f"Проверка демо-лимита, {ma['level']} записей", ma["mean_ms"], mb["mean_ms"])
    plot_compare(da, db, a, b)
    if da["environment"].get("git_commit") == db["environment"].get("git_commit"):
        print("ВНИМАНИЕ: оба замера сделаны на одной и той же фиксации.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--label", default="run")
    ap.add_argument("--repeats", type=int, default=5)
    ap.add_argument("--online", action="store_true")
    ap.add_argument("--profile", action="store_true")
    ap.add_argument("--log-levels", default="1000,10000,100000")
    ap.add_argument("--concurrency", default="1,5,10")
    ap.add_argument("--compare", nargs=2, metavar=("A", "B"))
    args = ap.parse_args()

    if args.compare:
        compare(*args.compare)
        return

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        prepare_env(args.online, Path(tmp) / "bench.db")
        data = {"label": args.label, "online": args.online, "repeats": args.repeats,
                "environment": environment_info()}
        data["operations"] = build_operations(args.repeats, only_search=args.online)
        if args.online:
            data["scale_logs"], data["scale_concurrency"] = [], []
        else:
            data["scale_logs"] = scale_search_logs([int(x) for x in args.log_levels.split(",")], args.repeats)
            data["scale_concurrency"] = scale_concurrency([int(x) for x in args.concurrency.split(",")],
                                                          args.repeats)
        if args.profile:
            data["profile"] = profile_search()

    out = RESULTS_DIR / f"{args.label}.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print_report(data)
    if data["scale_logs"]:
        plot(data, args.label)
    print(f"\nРезультаты сохранены: {out}")


if __name__ == "__main__":
    main()
