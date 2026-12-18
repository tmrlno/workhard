"""Read-only exercise catalog loaded from data/exercises.json."""
from functools import lru_cache
import json

from .config import DATA_FILE


@lru_cache
def load() -> dict:
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    data["muscle_by_slug"] = {m["slug"]: m for m in data["muscles"]}
    data["exercise_by_id"] = {e["id"]: e for e in data["exercises"]}
    return data


def muscles() -> list[dict]:
    d = load()
    counts: dict[str, int] = {}
    for e in d["exercises"]:
        counts[e["muscle"]] = counts.get(e["muscle"], 0) + 1
    return [{**m, "exercise_count": counts.get(m["slug"], 0)} for m in d["muscles"]]


def muscle(slug: str) -> dict | None:
    return load()["muscle_by_slug"].get(slug)


def exercise(ex_id: str) -> dict | None:
    return load()["exercise_by_id"].get(ex_id)


def search(muscle: str | None = None, difficulty: int | None = None,
           equipment: str | None = None, q: str | None = None) -> list[dict]:
    q = (q or "").strip().lower()
    d = load()
    out = []
    for e in d["exercises"]:
        if muscle and e["muscle"] != muscle:
            continue
        if difficulty and e["difficulty"] != difficulty:
            continue
        if equipment and e["equipment"].lower() != equipment.lower():
            continue
        if q and q not in e["name"].lower() and q not in d["muscle_by_slug"][e["muscle"]]["name"].lower():
            continue
        out.append(e)
    return out
