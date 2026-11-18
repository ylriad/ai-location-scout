"""
Функциональные тесты AI Location Scout (практическая работа № 6).

Каждый тест соответствует тестовому сценарию TC-xx из плана тестирования
и проверяет функциональное требование FR-xx из практической работы № 2.
Все проверки выполняются во временной базе (фикстура temp_db) и, где есть
обращения к внешним сервисам, в автономном режиме (фикстура offline).

Запуск:  pytest tests/test_functional.py -v
"""

import asyncio
import time

import httpx
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from importlib import import_module

# Модуль маршрутов (имя app.routes.router в пакете занято объектом APIRouter)
api = import_module("app.routes.router")
from app.db import get_db_connection
from app.models.schemas import (
    RegisterRequest, LoginRequest, ScoutRequest, PersonalScoutRequest, ScoringRequest,
)
from app.agent.agent import LocationScoutAgent
from app.agent.personal_agent import PersonalScoutAgent
from app.tools.scoring import score_location, calc_roi, _label
from app.tools.personal_poi import geocode_destination, LANDMARK_COORDINATES
from app.tools.krisha import scrape_krisha_listings

VALID_USER = dict(name="Тестовый Пользователь", phone_number="+77001234567",
                  email="Tester@Example.com", password="secret123", consent=True)


async def _register(fake, **override):
    resp = fake.Response()
    data = await api.register(RegisterRequest(**{**VALID_USER, **override}), resp)
    return data, resp.cookies


# ── FR-01, FR-02, FR-17: учётные записи ──────────────────────────────────────

async def test_tc01_register_valid_user(temp_db, fake):
    """TC-01. Регистрация с корректными данными: сеанс открыт, почта сохранена в нижнем регистре."""
    data, cookies = await _register(fake)
    assert data["status"] == "ok"
    assert data["email"] == "tester@example.com"
    assert "session_token" in cookies
    conn = get_db_connection()
    row = conn.execute("SELECT email, password_hash, consent FROM users").fetchone()
    conn.close()
    assert row["email"] == "tester@example.com"
    assert row["password_hash"] != VALID_USER["password"]      # пароль хранится только в виде хэша
    assert row["consent"] == 1


async def test_tc02_duplicate_email_rejected(temp_db, fake):
    """TC-02. Повторная регистрация той же почты в другом регистре отклоняется (400)."""
    await _register(fake)
    with pytest.raises(HTTPException) as exc:
        await _register(fake, email="TESTER@example.COM")
    assert exc.value.status_code == 400


@pytest.mark.parametrize("field, value", [
    ("name", "   "),                 # пустое имя
    ("email", "not-an-email"),       # неверный формат почты
    ("email", ""),                   # пустая почта
    ("password", ""),                # пустой пароль
    ("password", "12345"),           # пароль короче 6 символов (граничное значение)
    ("phone_number", ""),            # пустой телефон
])
def test_tc04_register_invalid_fields_rejected(field, value):
    """TC-04. Некорректные и пустые поля регистрации отклоняются проверкой модели (ответ 422)."""
    with pytest.raises(ValidationError):
        RegisterRequest(**{**VALID_USER, field: value})


def test_tc04_register_boundary_password_accepted():
    """TC-04. Граничное допустимое значение: пароль ровно из 6 символов принимается."""
    assert RegisterRequest(**{**VALID_USER, "password": "123456"}).password == "123456"


async def test_tc05_tc06_login(temp_db, fake):
    """TC-05/06. Вход с верными данными (почта в другом регистре) и с неверным паролем."""
    await _register(fake)
    resp = fake.Response()
    data = await api.login(LoginRequest(email="TESTER@EXAMPLE.COM", password="secret123"), resp)
    assert data["email"] == "tester@example.com" and "session_token" in resp.cookies

    with pytest.raises(HTTPException) as exc:
        await api.login(LoginRequest(email="tester@example.com", password="wrong-pass"), fake.Response())
    assert exc.value.status_code == 401


async def test_tc07_logout_and_profile(temp_db, fake):
    """TC-07. Профиль доступен с cookie сеанса; после выхода cookie удаляется, профиль недоступен (401)."""
    _, cookies = await _register(fake)
    me = await api.get_me(fake.Request(cookies=cookies))
    assert me["email"] == "tester@example.com"

    resp = fake.Response()
    await api.logout(resp)
    assert "session_token" in resp.deleted
    with pytest.raises(HTTPException) as exc:
        await api.get_me(fake.Request(cookies={}))
    assert exc.value.status_code == 401


# ── FR-13: демонстрационный доступ ───────────────────────────────────────────

async def test_tc08_tc09_guest_demo_limit(temp_db, offline, fake):
    """TC-08/09. Первый поиск гостя – один объект с закрытыми показателями; повторный – 403."""
    first = await api.scout(ScoutRequest(top_n=3), fake.Request(cookies={"demo_visitor_id": "g1"}, ip="10.0.0.5"),
                            fake.Response())
    assert len(first.top_locations) == 1
    loc = first.top_locations[0]
    assert loc.traffic_score == "locked" and loc.est_annual_roi_pct == "locked"
    assert "Locked" in first.report_md

    for cookies, ip in (({"demo_visitor_id": "g1"}, "10.0.0.5"),   # тот же гость
                        ({}, "10.0.0.5"),                           # другой гость за тем же IP
                        ({"demo_visitor_id": "g1"}, "10.9.9.9")):   # тот же cookie с другого IP
        with pytest.raises(HTTPException) as exc:
            await api.scout(ScoutRequest(), fake.Request(cookies=cookies, ip=ip), fake.Response())
        assert exc.value.status_code == 403


# ── FR-03, FR-05, FR-06, FR-08, FR-09, FR-10: коммерческий поиск ─────────────

async def test_tc10_business_search_logged_in(temp_db, offline, fake):
    """TC-10. Вошедший пользователь получает N=3 объекта с полными показателями, по убыванию балла."""
    _, cookies = await _register(fake)
    res = await api.scout(ScoutRequest(business_type="coffee shop", budget=5_000_000, top_n=3),
                          fake.Request(cookies=cookies), fake.Response())
    assert len(res.top_locations) == 3
    scores = [l.final_score for l in res.top_locations]
    assert scores == sorted(scores, reverse=True)
    for l in res.top_locations:
        assert 0 <= l.final_score <= 100
        assert isinstance(l.est_annual_roi_pct, float)
        assert l.traffic_score != "locked"
    assert res.report_source == "template" and len(res.report_md) > 100   # без ключа – шаблонный отчёт


@pytest.mark.parametrize("top_n", [1, 10])
async def test_tc11_top_n_boundaries(offline, top_n):
    """TC-11. Граничные значения N: возвращается ровно N объектов (N = 1 и N = 10)."""
    res = await LocationScoutAgent(top_n=top_n).run(ScoutRequest(top_n=top_n))
    assert len(res.top_locations) == top_n


@pytest.mark.parametrize("kwargs", [
    {"top_n": 0}, {"top_n": 11},               # за пределами 1…10
    {"budget": 0}, {"budget": -100},           # бюджет должен быть больше 0
    {"area_size": 0}, {"area_size": -50},      # площадь должна быть больше 0
])
def test_tc12_business_search_invalid_params(kwargs):
    """TC-11/12. Недопустимые параметры коммерческого поиска отклоняются (422)."""
    with pytest.raises(ValidationError):
        ScoutRequest(**kwargs)


# ── FR-04, FR-07, FR-11, FR-16, FR-18: поиск жилья ───────────────────────────

async def test_tc13_personal_search(offline):
    """TC-13. Поиск жилья у КБТУ: N квартир, расстояние и ссылка на пешеходный маршрут 2GIS."""
    req = PersonalScoutRequest(destination="KBTU, Almaty", price_min=150_000, price_max=400_000, top_n=3)
    res = await PersonalScoutAgent(top_n=3).run(req)
    assert len(res.top_locations) == 3
    for l in res.top_locations:
        assert l.directions_url.startswith("https://2gis.ru/routeSearch/rsType/pedestrian/")
        assert l.distance_km is not None and l.distance_km >= 0
        assert 150_000 <= l.avg_rent_kzt <= 400_000


def test_tc14_price_range_inverted_rejected():
    """TC-14. Минимальная цена больше максимальной – запрос отклоняется (422)."""
    with pytest.raises(ValidationError):
        PersonalScoutRequest(price_min=500_000, price_max=100_000)
    # граничный случай: min == max допустим
    assert PersonalScoutRequest(price_min=300_000, price_max=300_000).price_max == 300_000


async def test_tc15_no_apartments_outside_price_range(offline):
    """TC-15. Если в диапазоне цен нет квартир, программа не подставляет квартиры вне диапазона."""
    req = PersonalScoutRequest(price_min=100_000, price_max=150_000, top_n=3)
    res = await PersonalScoutAgent(top_n=3).run(req)
    for l in res.top_locations:
        assert 100_000 <= l.avg_rent_kzt <= 150_000
    assert res.total_evaluated == len(res.top_locations)


async def test_tc16_unknown_destination_falls_back_to_kbtu(offline):
    """TC-16. Неизвестный ориентир без доступа к геокодеру заменяется координатами КБТУ."""
    assert await geocode_destination("Несуществующий ориентир 12345") == LANDMARK_COORDINATES["kbtu"]
    assert await geocode_destination("KazNU") == LANDMARK_COORDINATES["kaznu"]


# ── FR-06, FR-08, FR-09: расчёты ─────────────────────────────────────────────

async def test_tc17_score_labels_boundaries():
    """TC-17. Итоговый балл по формуле весов и метки качества на границах интервалов."""
    r = await score_location({"traffic_score": 100, "competitor_gap": 0,
                              "rent_affordable": 50, "demographics_fit": 25})
    assert r["final_score"] == pytest.approx(100 * 0.35 + 0 * 0.25 + 50 * 0.20 + 25 * 0.20)
    assert (_label(85), _label(84.99), _label(70), _label(69.99)) == ("Excellent", "Good", "Good", "Fair")
    assert (_label(55), _label(54.99), _label(40), _label(39.99)) == ("Fair", "Below average", "Below average", "Poor")
    assert _label(55, "ru") == "Средне" and _label(55, "kk") == "Орташа"
    with pytest.raises(ValidationError):
        ScoringRequest(traffic_score=101, competitor_gap=50, rent_affordable=50)


def test_tc18_roi_calculation():
    """TC-18. ROI: выручка, затраты, прибыль и годовая доходность по контрольному примеру."""
    roi = calc_roi(traffic_score=50, rent_kzt=500_000, budget_kzt=1_000_000, business_type="coffee shop")
    # 50 посетителей/день × 30 дней × 2 000 ₸ = 3 000 000 ₸; затраты = 500 000 + 40 % выручки
    assert roi["monthly_revenue"] == 3_000_000
    assert roi["monthly_cost"] == 1_700_000
    assert roi["monthly_profit"] == 1_300_000
    assert roi["annual_roi_pct"] == 130.0
    assert calc_roi(50, 500_000, 0)["annual_roi_pct"] == 0.0   # нулевой бюджет не вызывает деления на 0


# ── FR-14: избранное ─────────────────────────────────────────────────────────

async def test_tc21_favorites_crud(temp_db, fake):
    """TC-21. Добавление, повторное сохранение без дубликата, получение и удаление избранного."""
    _, cookies = await _register(fake)
    req = lambda body=None: fake.Request(cookies=cookies, body=body)

    await api.save_favorite(req({"location_id": "loc-1", "location_data": {"id": "loc-1", "name": "Old"}}))
    await api.save_favorite(req({"location_id": "loc-1", "location_data": {"id": "loc-1", "name": "New"}}))
    favs = (await api.get_favorites(req()))["favorites"]
    assert len(favs) == 1 and favs[0]["name"] == "New"

    await api.delete_favorite("loc-1", req())
    assert (await api.get_favorites(req()))["favorites"] == []


async def test_tc22_favorites_errors(temp_db, fake):
    """TC-22. Избранное без входа – 401; запрос без идентификатора локации – 400."""
    with pytest.raises(HTTPException) as exc:
        await api.get_favorites(fake.Request(cookies={}))
    assert exc.value.status_code == 401

    _, cookies = await _register(fake)
    with pytest.raises(HTTPException) as exc:
        await api.save_favorite(fake.Request(cookies=cookies, body={"name": "no id"}))
    assert exc.value.status_code == 400


# ── FR-10, FR-12, FR-19: внешние сервисы недоступны ──────────────────────────

async def test_tc19_tc23_external_services_unavailable(offline):
    """TC-19/23. Без сети и ключей: объявления – пустой список, отчёт – шаблон, ошибки сервера нет."""
    t0 = time.perf_counter()
    assert await scrape_krisha_listings("almaty", "coffee shop", limit=6) == []
    res = await LocationScoutAgent(top_n=3).run(ScoutRequest(lang="ru"))
    assert res.report_source == "template"
    assert {l.traffic_source for l in res.top_locations} == {"average"}   # пропуски помечены как средние
    assert time.perf_counter() - t0 < 10


def test_tc24_repeated_search_in_new_event_loops(offline, monkeypatch):
    """TC-24. Повторный поиск в новом цикле событий (тест, скрипт, перезапуск обработчика)
    возвращает полный результат, а не часть кандидатов."""
    async def slow_offline(self, request, *args, **kwargs):
        await asyncio.sleep(0.02)                       # сетевая задержка перед ошибкой
        raise httpx.ConnectError("offline", request=request)

    monkeypatch.setattr(httpx.AsyncClient, "send", slow_offline)
    import app.tools.rent as rent
    for _ in range(2):
        rent._KRISHA_CACHE.clear()                      # кэш объявлений устарел
        res = asyncio.run(LocationScoutAgent(top_n=3).run(ScoutRequest(top_n=3)))
        assert len(res.top_locations) == 3
