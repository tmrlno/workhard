// Run: node --test frontend/tests
const test = require("node:test");
const assert = require("node:assert/strict");
const calc = require("../assets/js/calc.js");
const cases = require("../../backend/tests/calc_cases.json");

test("BMI for 75 kg / 178 cm is 23.7 (norm)", () => {
  const r = calc.bmi({ weight: 75, height: 178 });
  assert.equal(r.bmi, 23.7);
  assert.equal(r.category, "Норма");
});

test("Mifflin–St Jeor BMR for male 28y 178cm 75kg", () => {
  assert.equal(calc.calories({ sex: "male", age: 28, height: 178, weight: 75, activity: 1.2 }).bmr, 1728);
});

test("water adds training and heat", () => {
  assert.deepEqual(calc.water({ weight: 60, minutes: 0, hot: true }), { ml: 2300, liters: 2.3, glasses: 10 });
});

test("rejects out-of-range input", () => {
  assert.throws(() => calc.bmi({ weight: 10, height: 178 }), RangeError);
  assert.throws(() => calc.calories({ sex: "male", age: 28, height: 178, weight: 75, activity: 2 }), RangeError);
});

test("matches shared fixtures (same as backend)", () => {
  for (const kind of ["bmi", "calories", "water"]) {
    for (const c of cases[kind]) assert.deepEqual(calc[kind](c.input), c.output, `${kind} ${JSON.stringify(c.input)}`);
  }
});
