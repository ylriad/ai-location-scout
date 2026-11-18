"""
Регрессионные тесты к дефектам, найденным при отладке (практические работы № 5.1, 5.2).
Запуск:  pytest tests/test_debug_fixes.py -v
"""

import logging
import re
import sqlite3
import time
from pathlib import Path

import pytest
from fastapi import HTTPException

from importlib import import_module

# Модуль маршрутов (имя app.routes.router в пакете занято объектом APIRouter)
api = import_module("app.routes.router")
from app.db import get_db_connection, add_user_favorite, get_user_favorites
from app.models.schemas import RegisterRequest, ScoutRequest

ROOT = Path(__file__).resolve().parent.parent


def _make_user(email="user@example.com"):
    conn = get_db_connection()
    cur = conn.execute(
        "INSERT INTO users (name, phone_number, email, password_hash, consent) VALUES (?,?,?,?,1)",
        ("Test User", "+70000000000", email, "x"),
    )
    conn.commit()
    uid = cur.lastrowid
    conn.close()
    return uid


def test_foreign_keys_enforced_and_cascade(temp_db):
    """Избранное нельзя привязать к несуществующему пользователю; удаление пользователя удаляет его избранное."""
    with pytest.raises(sqlite3.IntegrityError):
        add_user_favorite(999, "loc-x", {"id": "loc-x"})

    uid = _make_user()
    add_user_favorite(uid, "loc-1", {"id": "loc-1"})
    conn = get_db_connection()
    conn.execute("DELETE FROM users WHERE id = ?", (uid,))
    conn.commit()
    left = conn.execute("SELECT COUNT(*) FROM favorites WHERE user_id = ?", (uid,)).fetchone()[0]
    conn.close()
    assert left == 0


def test_corrupted_favorite_is_skipped_and_logged(temp_db, caplog):
    uid = _make_user()
    add_user_favorite(uid, "ok", {"id": "ok", "name": "Valid"})
    conn = get_db_connection()
    conn.execute(
        "INSERT INTO favorites (user_id, location_id, location_data) VALUES (?, 'bad', '{broken')", (uid,)
    )
    conn.commit()
    conn.close()

    with caplog.at_level(logging.WARNING, logger="app.db"):
        favs = get_user_favorites(uid)
    assert [f["id"] for f in favs] == ["ok"]
    assert any("bad" in rec.getMessage() for rec in caplog.records)


async def test_workers_without_token_returns_fast_notice(offline):
    from app.tools.workers import get_workers
    t0 = time.perf_counter()
    res = await get_workers("coffee shop", "Almaty", "ru")
    elapsed = time.perf_counter() - t0
    assert elapsed < 2.0
    assert res["candidates"] == []
    assert "hh.kz/search/resume" in res["workers_md"]


async def test_register_requires_consent(temp_db, fake):
    req = RegisterRequest(name="Aliya", phone_number="+77001112233",
                          email="noconsent@example.com", password="secret123", consent=False)
    with pytest.raises(HTTPException) as exc:
        await api.register(req, fake.Response())
    assert exc.value.status_code == 400
    conn = get_db_connection()
    assert conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0
    conn.close()


async def test_favorites_invalid_json_is_client_error(temp_db, fake):
    resp = fake.Response()
    await api.register(RegisterRequest(name="A", phone_number="+77000000001",
                                       email="fav@example.com", password="secret123", consent=True), resp)
    cookies = dict(resp.cookies)
    for body in ("{broken json", "[1, 2, 3]"):
        with pytest.raises(HTTPException) as exc:
            await api.save_favorite(fake.Request(cookies=cookies, body=body))
        assert exc.value.status_code == 400


async def test_failed_guest_search_does_not_consume_demo_attempt(temp_db, offline, fake, monkeypatch):
    async def broken_run(self, request, is_demo=False):
        raise RuntimeError("simulated agent failure")

    original = api.LocationScoutAgent.run
    monkeypatch.setattr(api.LocationScoutAgent, "run", broken_run)
    cookies = {"demo_visitor_id": "guest-1"}
    with pytest.raises(HTTPException) as exc:
        await api.scout(ScoutRequest(), fake.Request(cookies=cookies, ip="10.1.1.1"), fake.Response())
    assert exc.value.status_code == 500

    monkeypatch.setattr(api.LocationScoutAgent, "run", original)
    result = await api.scout(ScoutRequest(), fake.Request(cookies=cookies, ip="10.1.1.1"), fake.Response())
    assert len(result.top_locations) == 1


def test_env_example_lists_all_variables():
    """Все переменные окружения, которые читает код, описаны в .env.example."""
    used = set()
    for py in list((ROOT / "app").rglob("*.py")) + [ROOT / "main.py"]:
        text = py.read_text(encoding="utf-8")
        used |= set(re.findall(r'(?:getenv|environ\.get)\(\s*"([A-Z0-9_]+)"', text))
    example = (ROOT / ".env.example").read_text(encoding="utf-8")
    declared = set(re.findall(r"^([A-Z0-9_]+)=", example, flags=re.M))
    assert used - declared == set(), f"Нет в .env.example: {sorted(used - declared)}"
