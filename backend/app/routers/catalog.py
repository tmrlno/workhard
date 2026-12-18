from fastapi import APIRouter, HTTPException, Query

from .. import catalog
from ..schemas import Exercise, Muscle, MuscleDetail

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/muscles", response_model=list[Muscle], summary="Все группы мышц")
def list_muscles():
    return catalog.muscles()


@router.get("/muscles/{slug}", response_model=MuscleDetail, summary="Мышца и её упражнения")
def get_muscle(slug: str):
    m = catalog.muscle(slug)
    if not m:
        raise HTTPException(404, "Мышца не найдена")
    exercises = catalog.search(muscle=slug)
    return {**m, "exercise_count": len(exercises), "exercises": exercises}


@router.get("/exercises", response_model=list[Exercise], summary="Поиск упражнений")
def list_exercises(
    muscle: str | None = None,
    difficulty: int | None = Query(None, ge=1, le=3),
    equipment: str | None = None,
    q: str | None = Query(None, max_length=60, description="Поиск по названию или мышце"),
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    return catalog.search(muscle, difficulty, equipment, q)[offset : offset + limit]


@router.get("/exercises/{exercise_id}", response_model=Exercise, summary="Упражнение")
def get_exercise(exercise_id: str):
    e = catalog.exercise(exercise_id)
    if not e:
        raise HTTPException(404, "Упражнение не найдено")
    return e
