"""
Общие фикстуры для функциональных тестов (практическая работа № 6).

* temp_db  – отдельная временная база SQLite для каждого теста,
             рабочая data/location_scout.db не затрагивается;
* offline  – автономный режим: любой внешний HTTP-запрос (Krisha.kz, 2GIS,
             hh.ru, Overpass) сразу завершается ошибкой соединения
             httpx.ConnectError, ключи внешних сервисов сброшены.
             Так проверяется работа на резервных данных, а результат не
             зависит от сети и состояния сторонних сайтов.
* FakeRequest / FakeResponse – минимальные объекты запроса и ответа для
             прямого вызова обработчиков маршрутов (FastAPI-декоратор
             возвращает исходную функцию, поэтому её можно вызвать напрямую).
"""

import json
from types import SimpleNamespace

import httpx
import pytest


async def _offline_send(self, request, *args, **kwargs):
    """Имитация недоступной сети: ошибка возникает сразу, без ожидания таймаута ОС."""
    raise httpx.ConnectError("offline mode: network disabled for tests", request=request)


@pytest.fixture
def temp_db(monkeypatch, tmp_path):
    db_file = tmp_path / "test_location_scout.db"
    monkeypatch.setattr("app.db.DB_PATH", db_file)
    from app.db import init_db
    init_db()
    yield db_file


@pytest.fixture
def offline(monkeypatch):
    monkeypatch.setattr(httpx.AsyncClient, "send", _offline_send)
    for var in ("TWOGIS_API_KEY", "ANTHROPIC_API_KEY", "APIFY_API_TOKEN", "HH_APP_TOKEN", "GOOGLE_MAPS_API_KEY"):
        monkeypatch.setenv(var, "")
    # Ключи, прочитанные модулями при импорте
    monkeypatch.setattr("app.tools.report.ANTHROPIC_API_KEY", "", raising=False)
    monkeypatch.setattr("app.tools.workers.APIFY_TOKEN", "", raising=False)
    monkeypatch.setattr("app.tools.workers.HH_APP_TOKEN", "", raising=False)
    # Кэш объявлений Krisha не должен переходить из теста в тест
    monkeypatch.setattr("app.tools.rent._KRISHA_CACHE", {}, raising=False)
    yield


class FakeResponse:
    """Запоминает cookie, которые обработчик устанавливает или удаляет."""

    def __init__(self):
        self.cookies: dict[str, str] = {}
        self.deleted: list[str] = []

    def set_cookie(self, key, value="", **kwargs):
        self.cookies[key] = value

    def delete_cookie(self, key, **kwargs):
        self.deleted.append(key)
        self.cookies.pop(key, None)


class FakeRequest:
    """Запрос с cookie, IP-адресом клиента и «сырым» телом."""

    def __init__(self, cookies=None, ip="10.0.0.1", body=None):
        self.cookies = dict(cookies or {})
        self.client = SimpleNamespace(host=ip)
        self._body = body

    async def json(self):
        if isinstance(self._body, (bytes, str)):
            return json.loads(self._body)   # некорректный текст → json.JSONDecodeError
        return self._body


@pytest.fixture
def fake():
    return SimpleNamespace(Request=FakeRequest, Response=FakeResponse)
