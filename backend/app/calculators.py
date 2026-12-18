"""Fitness calculators. Mirrors frontend/assets/js/calc.js; both are tested against tests/calc_cases.json."""
import math

ACTIVITY_LEVELS = (1.2, 1.375, 1.55, 1.725, 1.9)
GOALS = {
    "lose": {"factor": 0.85, "protein": 2.0},
    "keep": {"factor": 1.0, "protein": 1.6},
    "gain": {"factor": 1.1, "protein": 1.8},
}
BMI_CLASSES = [
    (16, "Выраженный дефицит массы"),
    (18.5, "Недостаточная масса"),
    (25, "Норма"),
    (30, "Избыточная масса"),
    (35, "Ожирение I степени"),
    (40, "Ожирение II степени"),
    (math.inf, "Ожирение III степени"),
]


def _round(value: float, step: int = 1) -> int:
    # JS Math.round semantics (half up), not Python's banker's rounding
    return int(math.floor(value / step + 0.5) * step)


def _r1(value: float) -> float:
    return math.floor(value * 10 + 0.5) / 10


def bmi(weight: float, height: float) -> dict:
    m = height / 100
    value = weight / (m * m)
    level, category = next((i, label) for i, (upper, label) in enumerate(BMI_CLASSES) if value < upper)
    return {
        "bmi": _r1(value),
        "category": category,
        "level": level,
        "healthy_min": _r1(18.5 * m * m),
        "healthy_max": _r1(24.9 * m * m),
    }


def calories(sex: str, age: int, height: float, weight: float, activity: float, goal: str = "keep") -> dict:
    bmr = 10 * weight + 6.25 * height - 5 * age + (5 if sex == "male" else -161)
    tdee = bmr * activity
    g = GOALS[goal]
    target = _round(tdee * g["factor"], 10)
    protein = _round(weight * g["protein"])
    fat = _round(weight * 0.9)
    carbs = max(0, _round((target - protein * 4 - fat * 9) / 4))
    return {
        "bmr": _round(bmr),
        "maintenance": _round(tdee, 10),
        "target": target,
        "goal": goal,
        "macros": {"protein": protein, "fat": fat, "carbs": carbs},
    }


def water(weight: float, minutes: int = 0, hot: bool = False) -> dict:
    total = _round(weight * 30 + minutes / 30 * 350 + (500 if hot else 0), 50)
    return {"ml": total, "liters": _r1(total / 1000), "glasses": math.ceil(total / 250)}
