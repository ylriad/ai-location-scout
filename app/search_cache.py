"""
In-memory cache of recent searches.

A search scrapes listings, geocodes addresses and scores every candidate –
that takes tens of seconds. When the user switches the interface language we
only need to re-localise the already computed results (names, labels, report),
so the raw ranked candidates are kept here under a random ``search_id``.

The cache is per-process and bounded (LRU + TTL); losing it on restart only
means the client falls back to the results it already has.
"""

from __future__ import annotations

import threading
import time
import uuid
from collections import OrderedDict
from typing import Any

MAX_ENTRIES = 256
TTL_SECONDS = 2 * 60 * 60  # 2 hours

_lock = threading.Lock()
_store: "OrderedDict[str, dict[str, Any]]" = OrderedDict()


def _evict_expired(now: float) -> None:
    expired = [k for k, v in _store.items() if now - v["created_at"] > TTL_SECONDS]
    for k in expired:
        _store.pop(k, None)


def put(entry: dict[str, Any]) -> str:
    """Store a search entry and return its id."""
    search_id = uuid.uuid4().hex
    now = time.time()
    with _lock:
        _evict_expired(now)
        entry = {**entry, "created_at": now, "reports": dict(entry.get("reports") or {})}
        _store[search_id] = entry
        while len(_store) > MAX_ENTRIES:
            _store.popitem(last=False)
    return search_id


def get(search_id: str) -> dict[str, Any] | None:
    now = time.time()
    with _lock:
        entry = _store.get(search_id)
        if entry is None:
            return None
        if now - entry["created_at"] > TTL_SECONDS:
            _store.pop(search_id, None)
            return None
        _store.move_to_end(search_id)
        return entry


def clear() -> None:
    with _lock:
        _store.clear()
