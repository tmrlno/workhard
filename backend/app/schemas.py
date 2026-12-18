"""Request/response models."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

ACTIVITY = (1.2, 1.375, 1.55, 1.725, 1.9)


# ---------------------------------------------------------------- catalog
class Muscle(BaseModel):
    slug: str
    name: str
    group: str
    views: list[str]
    description: str
    exercise_count: int | None = None


class Exercise(BaseModel):
    id: str
    muscle: str
    secondary: list[str]
    name: str
    difficulty: int = Field(ge=1, le=3)
    equipment: str
    sets: str
    reps: str
    steps: list[str]
    tip: str | None = None


class MuscleDetail(Muscle):
    exercises: list[Exercise]


# ------------------------------------------------------------ calculators
class BmiIn(BaseModel):
    weight: float = Field(ge=30, le=300, description="кг")
    height: float = Field(ge=120, le=230, description="см")


class BmiOut(BaseModel):
    bmi: float
    category: str
    level: int
    healthy_min: float
    healthy_max: float


class CaloriesIn(BaseModel):
    sex: Literal["male", "female"]
    age: int = Field(ge=14, le=100)
    height: float = Field(ge=120, le=230)
    weight: float = Field(ge=30, le=300)
    activity: float = Field(1.55, description="1.2 | 1.375 | 1.55 | 1.725 | 1.9")
    goal: Literal["lose", "keep", "gain"] = "keep"

    @field_validator("activity")
    @classmethod
    def known_activity(cls, v: float) -> float:
        if v not in ACTIVITY:
            raise ValueError(f"activity must be one of {ACTIVITY}")
        return v


class Macros(BaseModel):
    protein: int
    fat: int
    carbs: int


class CaloriesOut(BaseModel):
    bmr: int
    maintenance: int
    target: int
    goal: str
    macros: Macros


class WaterIn(BaseModel):
    weight: float = Field(ge=30, le=300)
    minutes: int = Field(0, ge=0, le=600, description="минут тренировки в день")
    hot: bool = False


class WaterOut(BaseModel):
    ml: int
    liters: float
    glasses: int


# ------------------------------------------------------------------- auth
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    email: str = Field(max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: str
    password: str


class User(BaseModel):
    id: int
    name: str
    email: str
    created_at: str


class AuthOut(BaseModel):
    token: str
    user: User


# ---------------------------------------------------------------- workout
class WorkoutItem(BaseModel):
    exercise_id: str
    done: bool = False


class Workout(BaseModel):
    items: list[WorkoutItem] = Field(max_length=100)


class SessionIn(BaseModel):
    date: datetime
    exercises: list[str] = Field(max_length=100)
    completed: int = Field(ge=0)
    total: int = Field(ge=0)


class SessionOut(BaseModel):
    id: int
    date: str
    exercises: list[str]
    completed: int
    total: int
