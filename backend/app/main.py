"""WorkHard API.

Run locally:   uvicorn app.main:app --reload      (from the backend/ folder)
Docs:          http://localhost:8000/docs
The same process serves the frontend at http://localhost:8000/
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import catalog, config, db
from .routers import auth, calc, workout
from .routers import catalog as catalog_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    catalog.load()
    yield


app = FastAPI(
    title="WorkHard API",
    version=config.VERSION,
    description="Каталог упражнений по группам мышц, фитнес-калькуляторы, аккаунты, план тренировки и журнал.",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["meta"], summary="Проверка доступности")
def health():
    data = catalog.load()
    return {"status": "ok", "version": config.VERSION, "muscles": len(data["muscles"]), "exercises": len(data["exercises"])}


for r in (catalog_router.router, calc.router, auth.router, workout.router):
    app.include_router(r)

# Frontend (single-page app) — mounted last so /api/* and /docs take priority.
if config.FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=config.FRONTEND_DIR, html=True), name="frontend")
