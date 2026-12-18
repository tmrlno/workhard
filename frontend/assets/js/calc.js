/* WorkHard calculators. Same formulas as backend/app/calculators.py (covered by tests on both sides). */
(function (root) {
  "use strict";

  const LIMITS = {
    age: [14, 100],
    height: [120, 230],
    weight: [30, 300],
    minutes: [0, 600],
  };

  const ACTIVITY = [
    { value: 1.2, label: "Минимальная — сидячая работа, без тренировок" },
    { value: 1.375, label: "Низкая — 1–3 тренировки в неделю" },
    { value: 1.55, label: "Средняя — 3–5 тренировок в неделю" },
    { value: 1.725, label: "Высокая — 6–7 тренировок в неделю" },
    { value: 1.9, label: "Очень высокая — 2 тренировки в день или физический труд" },
  ];

  const GOALS = {
    lose: { factor: 0.85, label: "Снижение веса", protein: 2.0 },
    keep: { factor: 1.0, label: "Поддержание", protein: 1.6 },
    gain: { factor: 1.1, label: "Набор массы", protein: 1.8 },
  };

  const BMI_CLASSES = [
    { max: 16, label: "Выраженный дефицит массы", note: "Нужна консультация врача", level: 0 },
    { max: 18.5, label: "Недостаточная масса", note: "Стоит обсудить питание со специалистом", level: 1 },
    { max: 25, label: "Норма", note: "Поддерживайте текущий режим", level: 2 },
    { max: 30, label: "Избыточная масса", note: "Добавьте активности и следите за калориями", level: 3 },
    { max: 35, label: "Ожирение I степени", note: "Рекомендуется консультация специалиста", level: 4 },
    { max: 40, label: "Ожирение II степени", note: "Рекомендуется консультация специалиста", level: 5 },
    { max: Infinity, label: "Ожирение III степени", note: "Нужна консультация врача", level: 6 },
  ];

  function check(name, value) {
    const [min, max] = LIMITS[name];
    if (typeof value !== "number" || !Number.isFinite(value)) throw new RangeError(`${name}: укажите число`);
    if (value < min || value > max) throw new RangeError(`${name}: допустимо от ${min} до ${max}`);
    return value;
  }

  const round = (v, step = 1) => Math.round(v / step) * step;

  /** Body-mass index (WHO classification). */
  function bmi({ weight, height }) {
    check("weight", weight); check("height", height);
    const m = height / 100;
    const value = weight / (m * m);
    const cls = BMI_CLASSES.find((c) => value < c.max);
    return {
      bmi: Math.round(value * 10) / 10,
      category: cls.label,
      note: cls.note,
      level: cls.level,
      healthyMin: Math.round(18.5 * m * m * 10) / 10,
      healthyMax: Math.round(24.9 * m * m * 10) / 10,
    };
  }

  /** Daily calories by Mifflin–St Jeor + macros for the goal. */
  function calories({ sex, age, height, weight, activity, goal = "keep" }) {
    check("age", age); check("height", height); check("weight", weight);
    if (!ACTIVITY.some((a) => a.value === activity)) throw new RangeError("activity: неизвестный уровень");
    if (!GOALS[goal]) throw new RangeError("goal: неизвестная цель");
    if (sex !== "male" && sex !== "female") throw new RangeError("sex: male или female");

    const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
    const tdee = bmr * activity;
    const g = GOALS[goal];
    const target = round(tdee * g.factor, 10);
    const protein = Math.round(weight * g.protein);
    const fat = Math.round(weight * 0.9);
    const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
    return {
      bmr: Math.round(bmr),
      maintenance: round(tdee, 10),
      target,
      goal,
      macros: { protein, fat, carbs },
    };
  }

  /** Daily water: 30 ml/kg + 350 ml per 30 min of training + 500 ml in heat. */
  function water({ weight, minutes = 0, hot = false }) {
    check("weight", weight); check("minutes", minutes);
    const base = weight * 30;
    const training = (minutes / 30) * 350;
    const total = round(base + training + (hot ? 500 : 0), 50);
    return { ml: total, liters: Math.round(total / 100) / 10, glasses: Math.ceil(total / 250) };
  }

  const api = { bmi, calories, water, ACTIVITY, GOALS, BMI_CLASSES, LIMITS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WHCalc = api;
})(typeof window !== "undefined" ? window : globalThis);
