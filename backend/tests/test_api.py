import json
from pathlib import Path

import pytest

from app import calculators

CASES = json.loads((Path(__file__).parent / "calc_cases.json").read_text(encoding="utf-8"))


# ------------------------------------------------------------------ meta
def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["exercises"] == 56


def test_frontend_is_served(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "WorkHard" in r.text


# --------------------------------------------------------------- catalog
def test_muscles(client):
    data = client.get("/api/muscles").json()
    assert len(data) == 14
    assert all(m["exercise_count"] == 4 for m in data)


def test_muscle_detail_and_404(client):
    r = client.get("/api/muscles/biceps")
    assert r.status_code == 200
    assert {e["muscle"] for e in r.json()["exercises"]} == {"biceps"}
    assert client.get("/api/muscles/nope").status_code == 404


def test_exercise_filters(client):
    hard = client.get("/api/exercises", params={"difficulty": 3}).json()
    assert hard and all(e["difficulty"] == 3 for e in hard)
    found = client.get("/api/exercises", params={"q": "планка"}).json()
    assert {e["id"] for e in found} == {"plank", "side-plank"}
    bar = client.get("/api/exercises", params={"equipment": "турник"}).json()
    assert bar and all(e["equipment"] == "Турник" for e in bar)
    assert client.get("/api/exercises/plank").json()["muscle"] == "abdominals"
    assert client.get("/api/exercises/unknown").status_code == 404


# ----------------------------------------------------------- calculators
@pytest.mark.parametrize("case", CASES["bmi"])
def test_bmi_matches_frontend(case):
    out = calculators.bmi(**case["input"])
    exp = case["output"]
    assert (out["bmi"], out["category"], out["level"]) == (exp["bmi"], exp["category"], exp["level"])
    assert (out["healthy_min"], out["healthy_max"]) == (exp["healthyMin"], exp["healthyMax"])


@pytest.mark.parametrize("case", CASES["calories"])
def test_calories_matches_frontend(case):
    assert calculators.calories(**case["input"]) == case["output"]


@pytest.mark.parametrize("case", CASES["water"])
def test_water_matches_frontend(case):
    assert calculators.water(**case["input"]) == case["output"]


def test_calc_endpoints_validate(client):
    assert client.post("/api/calc/bmi", json={"weight": 75, "height": 178}).json()["bmi"] == 23.7
    assert client.post("/api/calc/bmi", json={"weight": 5, "height": 178}).status_code == 422
    r = client.post("/api/calc/calories", json={"sex": "female", "age": 30, "height": 165, "weight": 60, "activity": 1.375, "goal": "lose"})
    assert r.status_code == 200 and r.json()["target"] > 1000
    assert client.post("/api/calc/calories", json={"sex": "x", "age": 30, "height": 165, "weight": 60}).status_code == 422
    assert client.post("/api/calc/calories", json={"sex": "male", "age": 30, "height": 165, "weight": 60, "activity": 3}).status_code == 422
    assert client.post("/api/calc/water", json={"weight": 70}).json()["ml"] == 2100


# ------------------------------------------------------------------ auth
def test_register_login_me(client, auth):
    assert client.get("/api/auth/me", headers=auth).json()["email"] == "test@example.com"
    dup = client.post("/api/auth/register", json={"name": "Тест", "email": "TEST@example.com", "password": "secret123"})
    assert dup.status_code == 409
    ok = client.post("/api/auth/login", json={"email": "test@example.com", "password": "secret123"})
    assert ok.status_code == 200 and ok.json()["token"]
    bad = client.post("/api/auth/login", json={"email": "test@example.com", "password": "wrong-pass"})
    assert bad.status_code == 401


def test_auth_required_and_bad_token(client):
    assert client.get("/api/workout").status_code == 401
    assert client.get("/api/workout", headers={"Authorization": "Bearer abc.def.ghi"}).status_code == 401


def test_register_validation(client):
    r = client.post("/api/auth/register", json={"name": "A", "email": "bad", "password": "123"})
    assert r.status_code == 422


# --------------------------------------------------------------- workout
def test_workout_roundtrip(client, auth):
    assert client.get("/api/workout", headers=auth).json() == {"items": []}
    items = [{"exercise_id": "plank", "done": True}, {"exercise_id": "push-ups", "done": False}]
    assert client.put("/api/workout", json={"items": items}, headers=auth).status_code == 200
    assert client.get("/api/workout", headers=auth).json()["items"] == items


def test_workout_rejects_unknown_and_duplicates(client, auth):
    r = client.put("/api/workout", json={"items": [{"exercise_id": "fly-to-moon"}]}, headers=auth)
    assert r.status_code == 422
    r = client.put("/api/workout", json={"items": [{"exercise_id": "plank"}, {"exercise_id": "plank"}]}, headers=auth)
    assert r.status_code == 422


def test_history(client, auth):
    body = {"date": "2026-12-18T08:00:00Z", "exercises": ["plank", "crunch"], "completed": 2, "total": 2}
    created = client.post("/api/history", json=body, headers=auth)
    assert created.status_code == 201
    sid = created.json()["id"]
    hist = client.get("/api/history", headers=auth).json()
    assert len(hist) == 1 and hist[0]["exercises"] == ["plank", "crunch"]
    bad = client.post("/api/history", json={**body, "completed": 5}, headers=auth)
    assert bad.status_code == 422
    assert client.delete(f"/api/history/{sid}", headers=auth).status_code == 204
    assert client.delete(f"/api/history/{sid}", headers=auth).status_code == 404


def test_users_are_isolated(client, auth):
    client.put("/api/workout", json={"items": [{"exercise_id": "plank"}]}, headers=auth)
    other = client.post("/api/auth/register", json={"name": "Другой", "email": "o@example.com", "password": "secret123"}).json()
    h2 = {"Authorization": f"Bearer {other['token']}"}
    assert client.get("/api/workout", headers=h2).json() == {"items": []}
