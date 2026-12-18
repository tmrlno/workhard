import json
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response, status

from .. import catalog
from ..db import get_db
from ..deps import current_user
from ..schemas import SessionIn, SessionOut, Workout

router = APIRouter(prefix="/api", tags=["workout"])


def _check_ids(ids: list[str]) -> None:
    unknown = [i for i in ids if not catalog.exercise(i)]
    if unknown:
        raise HTTPException(422, f"Неизвестные упражнения: {', '.join(unknown)}")


@router.get("/workout", response_model=Workout, summary="Текущий план тренировки")
def get_workout(user=Depends(current_user), db: sqlite3.Connection = Depends(get_db)):
    rows = db.execute(
        "SELECT exercise_id, done FROM workout_items WHERE user_id = ? ORDER BY position", (user["id"],)
    ).fetchall()
    return {"items": [{"exercise_id": r["exercise_id"], "done": bool(r["done"])} for r in rows]}


@router.put("/workout", response_model=Workout, summary="Сохранить план (полная замена)")
def put_workout(body: Workout, user=Depends(current_user), db: sqlite3.Connection = Depends(get_db)):
    ids = [i.exercise_id for i in body.items]
    _check_ids(ids)
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Упражнения в плане не должны повторяться")
    db.execute("DELETE FROM workout_items WHERE user_id = ?", (user["id"],))
    db.executemany(
        "INSERT INTO workout_items (user_id, position, exercise_id, done) VALUES (?, ?, ?, ?)",
        [(user["id"], pos, i.exercise_id, int(i.done)) for pos, i in enumerate(body.items)],
    )
    return body


def _session(row: sqlite3.Row) -> dict:
    return {**dict(row), "exercises": json.loads(row["exercises"])}


@router.get("/history", response_model=list[SessionOut], summary="История тренировок")
def history(limit: int = 50, user=Depends(current_user), db: sqlite3.Connection = Depends(get_db)):
    rows = db.execute(
        "SELECT id, date, exercises, completed, total FROM sessions WHERE user_id = ? ORDER BY date DESC LIMIT ?",
        (user["id"], min(max(limit, 1), 200)),
    ).fetchall()
    return [_session(r) for r in rows]


@router.post("/history", response_model=SessionOut, status_code=status.HTTP_201_CREATED, summary="Записать тренировку")
def add_session(body: SessionIn, user=Depends(current_user), db: sqlite3.Connection = Depends(get_db)):
    _check_ids(body.exercises)
    if body.completed > body.total:
        raise HTTPException(422, "completed не может быть больше total")
    cur = db.execute(
        "INSERT INTO sessions (user_id, date, exercises, completed, total) VALUES (?, ?, ?, ?, ?)",
        (user["id"], body.date.isoformat(), json.dumps(body.exercises), body.completed, body.total),
    )
    row = db.execute("SELECT id, date, exercises, completed, total FROM sessions WHERE id = ?", (cur.lastrowid,)).fetchone()
    return _session(row)


@router.delete("/history/{session_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Удалить запись")
def delete_session(session_id: int, user=Depends(current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.execute("DELETE FROM sessions WHERE id = ? AND user_id = ?", (session_id, user["id"]))
    if not cur.rowcount:
        raise HTTPException(404, "Запись не найдена")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
