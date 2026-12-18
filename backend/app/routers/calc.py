from fastapi import APIRouter

from .. import calculators
from ..schemas import BmiIn, BmiOut, CaloriesIn, CaloriesOut, WaterIn, WaterOut

router = APIRouter(prefix="/api/calc", tags=["calculators"])


@router.post("/bmi", response_model=BmiOut, summary="Индекс массы тела")
def bmi(body: BmiIn):
    return calculators.bmi(body.weight, body.height)


@router.post("/calories", response_model=CaloriesOut, summary="Норма калорий и БЖУ (Миффлин — Сан Жеор)")
def calories(body: CaloriesIn):
    return calculators.calories(**body.model_dump())


@router.post("/water", response_model=WaterOut, summary="Норма воды")
def water(body: WaterIn):
    return calculators.water(body.weight, body.minutes, body.hot)
