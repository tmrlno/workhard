import sqlite3

from fastapi import APIRouter, Depends, HTTPException, status

from ..db import get_db
from ..deps import current_user
from ..schemas import AuthOut, LoginIn, RegisterIn, User
from ..security import create_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user(row: sqlite3.Row) -> dict:
    return {k: row[k] for k in ("id", "name", "email", "created_at")}


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED, summary="Регистрация")
def register(body: RegisterIn, db: sqlite3.Connection = Depends(get_db)):
    email = body.email.strip().lower()
    if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        raise HTTPException(status.HTTP_409_CONFLICT, "Этот email уже зарегистрирован")
    cur = db.execute(
        "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
        (body.name.strip(), email, hash_password(body.password)),
    )
    row = db.execute("SELECT id, name, email, created_at FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"token": create_token(row["id"]), "user": _user(row)}


@router.post("/login", response_model=AuthOut, summary="Вход")
def login(body: LoginIn, db: sqlite3.Connection = Depends(get_db)):
    row = db.execute("SELECT * FROM users WHERE email = ?", (body.email.strip().lower(),)).fetchone()
    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Неверный email или пароль")
    return {"token": create_token(row["id"]), "user": _user(row)}


@router.get("/me", response_model=User, summary="Текущий пользователь")
def me(user: sqlite3.Row = Depends(current_user)):
    return _user(user)
