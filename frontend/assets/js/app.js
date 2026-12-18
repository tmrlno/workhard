/* WorkHard SPA: hash router + views. No build step: runs from disk, GitHub Pages or the FastAPI server. */
(function () {
  "use strict";

  const D = window.WH_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const app = $("#app");

  const MUSCLE = Object.fromEntries(D.muscles.map((m) => [m.slug, m]));
  const EX = Object.fromEntries(D.exercises.map((e) => [e.id, e]));
  const byMuscle = (slug) => D.exercises.filter((e) => e.muscle === slug);
  const DIFF = { 1: "Лёгкая", 2: "Средняя", 3: "Сложная" };
  const EQUIPMENT = [...new Set(D.exercises.map((e) => e.equipment))].sort((a, b) => a.localeCompare(b, "ru"));

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many;
  };
  const exWord = (n) => `${n} ${plural(n, "упражнение", "упражнения", "упражнений")}`;

  const prefs = {
    get sex() { try { return localStorage.getItem("wh.sex") || "male"; } catch { return "male"; } },
    set sex(v) { try { localStorage.setItem("wh.sex", v); } catch { /* ignore */ } },
    get profile() { try { return JSON.parse(localStorage.getItem("wh.profile")) || {}; } catch { return {}; } },
    set profile(v) { try { localStorage.setItem("wh.profile", JSON.stringify(v)); } catch { /* ignore */ } },
  };

  const ICON = {
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z"/></svg>',
    up: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    fire: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.8 1.2 2.7 2 3 0-3-.5-5.5 1-8.5Z"/></svg>',
    drop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/></svg>',
    scale: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M8 10a5 5 0 0 1 8 0M12 10l1.5-2"/></svg>',
    arrow: "→",
  };

  /* --------------------------------------------------------------- helpers */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
  }

  const diffBadge = (d) => `<span class="tag"><span class="diff" data-level="${d}" aria-hidden="true"><i></i><i></i><i></i></span>${DIFF[d]}</span>`;
  const ytLink = (ex) => `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name + " техника выполнения")}`;

  function addBtn(ex, size = "") {
    const added = Store.has(ex.id);
    return `<button class="btn ${added ? "added" : "btn-primary"} ${size}" data-add="${ex.id}" aria-pressed="${added}">` +
      `${added ? ICON.check + " В тренировке" : ICON.plus + " В тренировку"}</button>`;
  }

  function exerciseCard(ex, { detailLink = true, h = "h2" } = {}) {
    const sec = ex.secondary.map((s) => `<a class="tag link" href="#/muscle/${s}">${esc(MUSCLE[s].name)}</a>`).join("");
    return `<article class="ex-card fade-in" id="ex-${ex.id}">
      <div class="ex-top">
        <div>
          <${h}>${detailLink ? `<a href="#/exercise/${ex.id}">${esc(ex.name)}</a>` : esc(ex.name)}</${h}>
          <div class="ex-meta">
            ${diffBadge(ex.difficulty)}
            <span class="tag">${esc(ex.equipment)}</span>
            <span class="tag">${esc(ex.sets)} × ${esc(ex.reps)}</span>
          </div>
        </div>
        ${addBtn(ex)}
      </div>
      <ol class="steps">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      ${ex.tip ? `<div class="tip"><b>Совет</b><span>${esc(ex.tip)}</span></div>` : ""}
      <div class="ex-actions">
        <a class="btn btn-ghost btn-sm" href="${ytLink(ex)}" target="_blank" rel="noopener">${ICON.play} Техника на YouTube</a>
        ${sec ? `<span class="ex-meta" style="margin:0;align-items:center"><span class="muted small">Также работают:</span>${sec}</span>` : ""}
      </div>
    </article>`;
  }

  function exerciseMini(ex) {
    return `<a class="ex-mini" href="#/exercise/${ex.id}">
      <span class="muted small">${esc(MUSCLE[ex.muscle].name)}</span>
      <h3>${esc(ex.name)}</h3>
      <div class="ex-meta" style="margin:0">${diffBadge(ex.difficulty)}<span class="tag">${esc(ex.equipment)}</span></div>
    </a>`;
  }

  function sexSwitch() {
    const s = prefs.sex;
    return `<div class="segmented" role="group" aria-label="Фигура">
      <button data-sex="male" aria-pressed="${s === "male"}">Мужчина</button>
      <button data-sex="female" aria-pressed="${s === "female"}">Женщина</button>
    </div>`;
  }

  function bindSexSwitch(rerender) {
    $$("[data-sex]", app).forEach((b) => b.addEventListener("click", () => {
      if (prefs.sex === b.dataset.sex) return;
      prefs.sex = b.dataset.sex;
      rerender();
    }));
  }

  /* ------------------------------------------------------------------ home */
  function viewHome() {
    document.title = "WorkHard — интерактивная карта мышц и упражнения";
    const sex = prefs.sex;
    app.innerHTML = `
      <section class="hero">
        <div class="container hero-grid">
          <div class="hero-text fade-in">
            <span class="eyebrow">Интерактивная карта мышц</span>
            <h1>Нажмите на мышцу — <em>получите тренировку</em></h1>
            <p class="lead">${D.exercises.length} упражнений с пошаговой техникой для ${D.muscles.length} групп мышц. Соберите свой план и отмечайте выполненное.</p>
            <div class="hero-controls">${sexSwitch()}</div>
            <div class="chips" id="chips">
              ${D.muscles.map((m) => `<a class="chip" data-chip="${m.slug}" href="#/muscle/${m.slug}">${esc(m.name)} <small>${byMuscle(m.slug).length}</small></a>`).join("")}
            </div>
          </div>
          <div class="map-stage fade-in" id="map">
            <div class="map-hint"><i></i>Наведите и нажмите на мышцу</div>
            ${BodyMap.pair({ sex, interactive: true })}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="stats">
            <div class="stat"><b>${D.muscles.length}</b><span>групп мышц</span></div>
            <div class="stat"><b>${D.exercises.length}</b><span>упражнений с техникой</span></div>
            <div class="stat"><b>3</b><span>калькулятора</span></div>
            <div class="stat"><b>2</b><span>фигуры: мужская и женская</span></div>
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:8px">
        <div class="container">
          <div class="section-head"><h2>Калькуляторы</h2><a class="btn btn-ghost btn-sm" href="#/tools/calories">Все калькуляторы ${ICON.arrow}</a></div>
          <div class="cards-3">
            ${toolCard("calories", ICON.fire, "Калории и БЖУ", "Норма калорий по формуле Миффлина — Сан Жеора и баланс белков, жиров и углеводов под вашу цель.")}
            ${toolCard("water", ICON.drop, "Норма воды", "Сколько пить в день с учётом веса, длительности тренировок и жары.")}
            ${toolCard("bmi", ICON.scale, "Индекс массы тела", "ИМТ, категория по шкале ВОЗ и диапазон здорового веса для вашего роста.")}
          </div>
        </div>
      </section>`;

    const map = $("#map");
    BodyMap.bind(map, {
      onSelect: (slug) => go(`/muscle/${slug}`),
      tooltip: (slug) => `${esc(MUSCLE[slug].name)}<small>${exWord(byMuscle(slug).length)}</small>`,
      onHover: (slug) => $$(".chip", app).forEach((c) => c.classList.toggle("hl", c.dataset.chip === slug)),
    });
    $$(".chip", app).forEach((c) => {
      c.addEventListener("mouseenter", () => $$(`.muscle`, map).forEach((g) => g.classList.toggle("hl", g.dataset.muscle === c.dataset.chip)));
      c.addEventListener("mouseleave", () => $$(`.muscle.hl`, map).forEach((g) => g.classList.remove("hl")));
    });
    bindSexSwitch(viewHome);
  }

  const toolCard = (kind, icon, title, text) =>
    `<a class="tool-card" href="#/tools/${kind}"><span class="ico">${icon}</span><h3>${title}</h3><p>${text}</p><span class="go">Рассчитать ${ICON.arrow}</span></a>`;

  /* ---------------------------------------------------------- muscle page */
  function viewMuscle(slug, query) {
    const m = MUSCLE[slug];
    if (!m) return viewNotFound();
    document.title = `${m.name} — упражнения | WorkHard`;
    const idx = D.muscles.indexOf(m);
    const prev = D.muscles[(idx - 1 + D.muscles.length) % D.muscles.length];
    const next = D.muscles[(idx + 1) % D.muscles.length];
    const level = Number(query.get("d")) || 0;
    const list = byMuscle(slug).filter((e) => !level || e.difficulty === level);

    app.innerHTML = `
      <div class="container page-head fade-in">
        <div class="crumbs"><a href="#/">Карта мышц</a><span>/</span><span>${esc(m.name)}</span></div>
        <h1>${esc(m.name)}</h1>
        <p>${esc(m.description)}</p>
      </div>
      <div class="container layout-side">
        <aside class="side-card">
          ${BodyMap.pair({ sex: prefs.sex, primary: [slug], className: "mini", captions: false })}
          <div class="legend"><span><i style="background:var(--accent)"></i>Целевая мышца</span></div>
          <h3>Другие мышцы</h3>
          <div class="chips">${D.muscles.filter((x) => x.slug !== slug).map((x) => `<a class="chip" href="#/muscle/${x.slug}">${esc(x.name)}</a>`).join("")}</div>
          <div class="muscle-nav">
            <a class="btn btn-ghost btn-sm" href="#/muscle/${prev.slug}">← ${esc(prev.name)}</a>
            <a class="btn btn-ghost btn-sm" href="#/muscle/${next.slug}">${esc(next.name)} →</a>
          </div>
        </aside>
        <section>
          <div class="toolbar">
            <div class="segmented" role="group" aria-label="Сложность">
              ${[0, 1, 2, 3].map((d) => `<button data-level="${d}" aria-pressed="${d === level}">${d ? DIFF[d] : "Все"}</button>`).join("")}
            </div>
            <span class="grow"></span>
            <span class="muted small">${exWord(list.length)}</span>
          </div>
          <div class="ex-list">${list.length ? list.map((e) => exerciseCard(e)).join("") :
            `<div class="empty"><h3>Нет упражнений этой сложности</h3><p>Попробуйте другой уровень.</p></div>`}</div>
        </section>
      </div>`;

    $$("[data-level]", app).forEach((b) => b.addEventListener("click", () => {
      const d = Number(b.dataset.level);
      go(`/muscle/${slug}${d ? `?d=${d}` : ""}`, { replace: true, keepScroll: true });
    }));
  }

  /* ------------------------------------------------------- exercise detail */
  function viewExercise(id) {
    const ex = EX[id];
    if (!ex) return viewNotFound();
    const m = MUSCLE[ex.muscle];
    document.title = `${ex.name} — техника | WorkHard`;
    const related = byMuscle(ex.muscle).filter((e) => e.id !== id);
    app.innerHTML = `
      <div class="container page-head fade-in">
        <div class="crumbs"><a href="#/">Карта мышц</a><span>/</span><a href="#/muscle/${m.slug}">${esc(m.name)}</a><span>/</span><span>${esc(ex.name)}</span></div>
      </div>
      <div class="container layout-side">
        <aside class="side-card">
          ${BodyMap.pair({ sex: prefs.sex, primary: [ex.muscle], secondary: ex.secondary, className: "mini", captions: false })}
          <div class="legend"><span><i style="background:var(--accent)"></i>Основная</span><span><i style="background:var(--secondary)"></i>Вспомогательные</span></div>
        </aside>
        <section>
          <div class="ex-list">${exerciseCard(ex, { detailLink: false, h: "h1" })}</div>
          ${related.length ? `<div class="section-head" style="margin:40px 0 16px"><h2>Ещё на ${esc(m.name.toLowerCase())}</h2></div>
          <div class="ex-grid">${related.map(exerciseMini).join("")}</div>` : ""}
        </section>
      </div>`;
  }

  /* ----------------------------------------------------- exercise catalog */
  function viewExercises(query) {
    document.title = "Все упражнения | WorkHard";
    const f = { q: query.get("q") || "", m: query.get("m") || "", d: query.get("d") || "", e: query.get("e") || "" };
    app.innerHTML = `
      <div class="container page-head fade-in">
        <h1>Упражнения</h1>
        <p>Каталог из ${exWord(D.exercises.length)}. Ищите по названию, мышце, сложности или инвентарю.</p>
      </div>
      <div class="container" style="padding:24px 0 64px">
        <div class="toolbar">
          <label class="field-search">${ICON.search}<input type="search" id="q" placeholder="Например, тяга или планка" value="${esc(f.q)}" aria-label="Поиск упражнений"></label>
          <select class="select" id="m" aria-label="Мышца"><option value="">Все мышцы</option>${D.muscles.map((m) => `<option value="${m.slug}" ${f.m === m.slug ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
          <select class="select" id="d" aria-label="Сложность"><option value="">Любая сложность</option>${[1, 2, 3].map((d) => `<option value="${d}" ${f.d == d ? "selected" : ""}>${DIFF[d]}</option>`).join("")}</select>
          <select class="select" id="e" aria-label="Инвентарь"><option value="">Любой инвентарь</option>${EQUIPMENT.map((e) => `<option ${f.e === e ? "selected" : ""}>${esc(e)}</option>`).join("")}</select>
        </div>
        <p class="muted small" id="count" style="margin-bottom:14px"></p>
        <div class="ex-grid" id="grid"></div>
      </div>`;

    const render = () => {
      const q = $("#q").value.trim().toLowerCase();
      const m = $("#m").value, d = Number($("#d").value), e = $("#e").value;
      const list = D.exercises.filter((x) =>
        (!q || x.name.toLowerCase().includes(q) || MUSCLE[x.muscle].name.toLowerCase().includes(q)) &&
        (!m || x.muscle === m) && (!d || x.difficulty === d) && (!e || x.equipment === e));
      $("#count").textContent = list.length ? `Найдено: ${exWord(list.length)}` : "";
      $("#grid").innerHTML = list.length ? list.map(exerciseMini).join("") :
        `<div class="empty" style="grid-column:1/-1"><h3>Ничего не нашлось</h3><p>Измените запрос или сбросьте фильтры.</p><button class="btn btn-ghost" id="reset">Сбросить фильтры</button></div>`;
      const r = $("#reset");
      if (r) r.addEventListener("click", () => { $("#q").value = ""; ["m", "d", "e"].forEach((k) => { $("#" + k).value = ""; }); render(); });
      const params = new URLSearchParams();
      if (q) params.set("q", $("#q").value.trim());
      if (m) params.set("m", m); if (d) params.set("d", d); if (e) params.set("e", e);
      const hash = "#/exercises" + (params.toString() ? "?" + params : "");
      if (location.hash !== hash) history.replaceState(null, "", hash);
    };
    ["q", "m", "d", "e"].forEach((id) => $("#" + id).addEventListener("input", render));
    render();
  }

  /* ----------------------------------------------------------- calculators */
  function viewTools(kind) {
    const tabs = { calories: "Калории и БЖУ", water: "Вода", bmi: "Индекс массы тела" };
    if (!tabs[kind]) return go("/tools/calories", { replace: true });
    document.title = `${tabs[kind]} — калькулятор | WorkHard`;
    const p = prefs.profile;
    const num = (id, label, unit, value, min, max, step = 1) => `<div class="field"><label for="${id}">${label}</label>
      <div class="unit"><input id="${id}" name="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${value ?? ""}" required><span>${unit}</span></div></div>`;
    const sexSel = `<div class="field"><span class="label">Пол</span><div class="segmented" role="group" aria-label="Пол" style="width:max-content">
      <button type="button" data-psex="male" aria-pressed="${(p.sex || prefs.sex) === "male"}">Мужской</button>
      <button type="button" data-psex="female" aria-pressed="${(p.sex || prefs.sex) === "female"}">Женский</button></div></div>`;

    let form = "";
    if (kind === "calories") {
      form = `${sexSel}
        <div class="form-row">${num("age", "Возраст", "лет", p.age ?? 28, 14, 100)}${num("height", "Рост", "см", p.height ?? 178, 120, 230)}</div>
        <div class="form-row">${num("weight", "Вес", "кг", p.weight ?? 75, 30, 300, 0.1)}
          <div class="field"><label for="goal">Цель</label><select id="goal">${Object.entries(WHCalc.GOALS).map(([k, g]) => `<option value="${k}" ${(p.goal || "keep") === k ? "selected" : ""}>${g.label}</option>`).join("")}</select></div></div>
        <div class="field"><label for="activity">Активность</label><select id="activity">${WHCalc.ACTIVITY.map((a) => `<option value="${a.value}" ${Number(p.activity || 1.55) === a.value ? "selected" : ""}>${a.label}</option>`).join("")}</select></div>`;
    } else if (kind === "water") {
      form = `<div class="form-row">${num("weight", "Вес", "кг", p.weight ?? 75, 30, 300, 0.1)}${num("minutes", "Тренировка в день", "мин", p.minutes ?? 45, 0, 600, 5)}</div>
        <label class="check"><input type="checkbox" id="hot" ${p.hot ? "checked" : ""}> Жаркая погода или сауна</label>`;
    } else {
      form = `<div class="form-row">${num("height", "Рост", "см", p.height ?? 178, 120, 230)}${num("weight", "Вес", "кг", p.weight ?? 75, 30, 300, 0.1)}</div>`;
    }

    app.innerHTML = `
      <div class="container page-head fade-in">
        <h1>Калькуляторы</h1>
        <p>Считается мгновенно, данные сохраняются в браузере для следующих расчётов.</p>
      </div>
      <div class="container">
        <nav class="tabs" aria-label="Калькуляторы">${Object.entries(tabs).map(([k, t]) => `<a href="#/tools/${k}" class="${k === kind ? "active" : ""}">${t}</a>`).join("")}</nav>
        <div class="calc">
          <form class="panel form" id="calc-form" novalidate>${form}<p class="field-error" id="err" role="alert"></p></form>
          <div class="panel result" id="out" aria-live="polite"></div>
        </div>
      </div>`;

    let psex = p.sex || prefs.sex;
    $$("[data-psex]", app).forEach((b) => b.addEventListener("click", () => {
      psex = b.dataset.psex;
      $$("[data-psex]", app).forEach((x) => x.setAttribute("aria-pressed", x === b));
      compute();
    }));

    const val = (id) => { const el = $("#" + id); return el ? Number(String(el.value).replace(",", ".")) : undefined; };
    const out = $("#out");

    function compute() {
      $("#err").textContent = "";
      try {
        if (kind === "calories") {
          const input = { sex: psex, age: val("age"), height: val("height"), weight: val("weight"), activity: Number($("#activity").value), goal: $("#goal").value };
          const r = WHCalc.calories(input);
          prefs.profile = { ...prefs.profile, ...input };
          out.innerHTML = `<span class="result-label">${WHCalc.GOALS[r.goal].label}</span>
            <div class="result-big">${r.target.toLocaleString("ru")}<small>ккал/день</small></div>
            <div class="macro"><div><b>${r.macros.protein}</b><span>белки, г</span></div><div><b>${r.macros.fat}</b><span>жиры, г</span></div><div><b>${r.macros.carbs}</b><span>углеводы, г</span></div></div>
            <div class="kv"><div><span>Базовый обмен (BMR)</span><b>${r.bmr.toLocaleString("ru")} ккал</b></div>
            <div><span>Поддержание веса</span><b>${r.maintenance.toLocaleString("ru")} ккал</b></div></div>
            <p class="muted small">Формула Миффлина — Сан Жеора. Дефицит 15% для снижения веса, профицит 10% для набора.</p>`;
        } else if (kind === "water") {
          const input = { weight: val("weight"), minutes: val("minutes") || 0, hot: $("#hot").checked };
          const r = WHCalc.water(input);
          prefs.profile = { ...prefs.profile, ...input };
          out.innerHTML = `<span class="result-label">Норма воды</span>
            <div class="result-big">${r.liters.toLocaleString("ru")}<small>л/день</small></div>
            <div class="water-glasses" aria-label="${r.glasses} стаканов">${"<i></i>".repeat(r.glasses)}</div>
            <div class="kv"><div><span>В миллилитрах</span><b>${r.ml.toLocaleString("ru")} мл</b></div><div><span>Стаканов по 250 мл</span><b>${r.glasses}</b></div></div>
            <p class="muted small">30 мл на кг веса + 350 мл на каждые 30 минут тренировки + 500 мл в жару.</p>`;
        } else {
          const input = { height: val("height"), weight: val("weight") };
          const r = WHCalc.bmi(input);
          prefs.profile = { ...prefs.profile, ...input };
          const pos = Math.min(100, Math.max(0, ((r.bmi - 12) / (45 - 12)) * 100));
          const rows = [["< 16", 0], ["16 — 18,4", 1], ["18,5 — 24,9", 2], ["25 — 29,9", 3], ["30 — 34,9", 4], ["35 — 39,9", 5], ["≥ 40", 6]];
          out.innerHTML = `<span class="result-label">Ваш ИМТ</span>
            <div class="result-big">${r.bmi.toLocaleString("ru")}<small>${esc(r.category)}</small></div>
            <div><div class="scale"><span class="marker" style="left:${pos}%"></span></div>
            <div class="scale-labels">${[12, 18.5, 25, 30, 35, 40, 45].map((v) => `<span style="left:${((v - 12) / 33) * 100}%">${v.toLocaleString("ru")}</span>`).join("")}</div></div>
            <div class="kv"><div><span>Здоровый вес для вашего роста</span><b>${r.healthyMin.toLocaleString("ru")}–${r.healthyMax.toLocaleString("ru")} кг</b></div>
            <div><span>Рекомендация</span><b>${esc(r.note)}</b></div></div>
            <table class="table"><thead><tr><th>ИМТ</th><th>Категория</th></tr></thead><tbody>
            ${rows.map(([range, lvl]) => `<tr class="${lvl === r.level ? "current" : ""}"><td>${range}</td><td>${WHCalc.BMI_CLASSES[lvl].label}</td></tr>`).join("")}
            </tbody></table>`;
        }
      } catch (e) {
        const names = { age: "Возраст", height: "Рост", weight: "Вес", minutes: "Время тренировки" };
        const [field, msg] = String(e.message).split(": ");
        $("#err").textContent = `${names[field] || field}: ${msg || ""}`;
      }
    }
    $("#calc-form").addEventListener("input", compute);
    $("#calc-form").addEventListener("submit", (e) => { e.preventDefault(); compute(); });
    compute();
  }

  /* ------------------------------------------------------------- workout */
  function viewWorkout() {
    document.title = "Моя тренировка | WorkHard";
    const items = Store.getWorkout().filter((i) => EX[i.id]);
    const done = items.filter((i) => i.done).length;
    const hist = Store.getHistory();

    const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const days = [...Array(7)].map((_, i) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d; });
    const sameDay = (a, b) => a.toDateString() === b.toDateString();
    const fmt = (iso) => new Date(iso).toLocaleDateString("ru", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

    app.innerHTML = `
      <div class="container page-head fade-in">
        <h1>Моя тренировка</h1>
        <p>${Store.synced ? `План синхронизирован с аккаунтом ${esc(Store.user.name)}.` : "План хранится в этом браузере." + (Store.apiAvailable ? ' <a href="#/account" style="color:var(--accent)">Войдите</a>, чтобы синхронизировать его.' : "")}</p>
      </div>
      <div class="container wo-grid" style="padding-top:24px">
        <section>
          ${items.length ? `
            <div class="panel" style="margin-bottom:16px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
                <div><b style="font-family:var(--font-display);font-size:22px">${done} из ${items.length}</b> <span class="muted">выполнено</span></div>
                <div style="display:flex;gap:8px"><button class="btn btn-ghost btn-sm btn-danger" id="clear">Очистить</button><button class="btn btn-primary btn-sm" id="finish" ${done ? "" : "disabled"}>Завершить тренировку</button></div>
              </div>
              <div class="progress"><i style="width:${(done / items.length) * 100}%"></i></div>
            </div>
            <div id="items">${items.map((it, i) => {
              const ex = EX[it.id];
              return `<div class="wo-item ${it.done ? "done" : ""}" data-id="${ex.id}">
                <button class="wo-check" data-act="done" aria-pressed="${it.done}" aria-label="Отметить выполнение">${it.done ? ICON.check : ""}</button>
                <div><h3><a href="#/exercise/${ex.id}">${esc(ex.name)}</a></h3><p>${esc(MUSCLE[ex.muscle].name)} · ${esc(ex.sets)} × ${esc(ex.reps)} · ${esc(ex.equipment)}</p></div>
                <div class="wo-actions">
                  <button class="btn btn-ghost btn-icon" data-act="up" aria-label="Выше" ${i === 0 ? "disabled" : ""}>${ICON.up}</button>
                  <button class="btn btn-ghost btn-icon" data-act="down" aria-label="Ниже" ${i === items.length - 1 ? "disabled" : ""}>${ICON.down}</button>
                  <button class="btn btn-ghost btn-icon" data-act="remove" aria-label="Удалить">${ICON.x}</button>
                </div></div>`;
            }).join("")}</div>` :
            `<div class="empty"><h3>План пока пуст</h3><p>Выберите мышцу на карте и добавьте упражнения кнопкой «В тренировку».</p><a class="btn btn-primary" href="#/">Открыть карту мышц</a></div>`}
        </section>
        <aside class="panel">
          <span class="result-label">Эта неделя</span>
          <div class="week">${days.map((d) => `<span class="${hist.some((h) => sameDay(new Date(h.date), d)) ? "on" : ""}" title="${d.toLocaleDateString("ru")}">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][(d.getDay() + 6) % 7]}</span>`).join("")}</div>
          <p class="muted small" style="margin-top:12px">Всего тренировок: <b style="color:var(--text)">${hist.length}</b></p>
          <h3 class="result-label" style="margin-top:22px;display:block">История</h3>
          <div class="history">${hist.length ? hist.slice(0, 8).map((h) => `<div><span>${fmt(h.date)}</span><b>${h.completed}/${h.total}</b></div>`).join("") : '<p class="muted small" style="padding:8px 0">Завершите первую тренировку — она появится здесь.</p>'}</div>
        </aside>
      </div>`;

    const list = $("#items");
    if (list) list.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const id = btn.closest(".wo-item").dataset.id;
      const arr = Store.getWorkout();
      const i = arr.findIndex((x) => x.id === id);
      if (btn.dataset.act === "done") arr[i] = { ...arr[i], done: !arr[i].done };
      if (btn.dataset.act === "remove") arr.splice(i, 1);
      if (btn.dataset.act === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      if (btn.dataset.act === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      await Store.setWorkout(arr);
    });
    const clear = $("#clear");
    if (clear) clear.addEventListener("click", async () => { if (confirm("Удалить все упражнения из плана?")) await Store.setWorkout([]); });
    const finish = $("#finish");
    if (finish) finish.addEventListener("click", async () => {
      finish.disabled = true;
      try { const r = await Store.finishWorkout(); toast(`Тренировка сохранена: ${r.completed} из ${r.total}`); }
      catch (err) { toast(err.message); finish.disabled = false; }
    });
  }

  /* ------------------------------------------------------------- account */
  function viewAccount(query) {
    document.title = "Аккаунт | WorkHard";
    const mode = query.get("mode") === "register" ? "register" : "login";
    let body;
    if (!Store.apiAvailable) {
      body = `<div class="panel form" style="text-align:center"><h2 style="font-size:22px">Регистрация не нужна</h2>
        <p class="muted">Всё работает без аккаунта: план тренировки и история сохраняются в этом браузере.</p>
        <a class="btn btn-primary" href="#/workout">Моя тренировка</a></div>`;
    } else if (Store.user) {
      const u = Store.user;
      body = `<div class="panel form"><span class="result-label">Вы вошли как</span>
        <div><h2 style="font-size:24px">${esc(u.name)}</h2><p class="muted">${esc(u.email)}</p></div>
        <div class="kv"><div><span>Упражнений в плане</span><b>${Store.getWorkout().length}</b></div><div><span>Тренировок в истории</span><b>${Store.getHistory().length}</b></div></div>
        <div style="display:flex;gap:10px"><a class="btn btn-primary" href="#/workout">Моя тренировка</a><button class="btn btn-ghost" id="logout">Выйти</button></div></div>`;
    } else {
      body = `<div class="segmented" style="margin-bottom:16px"><button data-mode="login" aria-pressed="${mode === "login"}">Вход</button><button data-mode="register" aria-pressed="${mode === "register"}">Регистрация</button></div>
        <form class="panel form" id="auth-form" novalidate>
          ${mode === "register" ? `<div class="field"><label for="name">Имя</label><input id="name" autocomplete="name" required minlength="2" maxlength="40"></div>` : ""}
          <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="password">Пароль</label><input id="password" type="password" autocomplete="${mode === "register" ? "new-password" : "current-password"}" required minlength="8"></div>
          <p class="field-error" id="err" role="alert"></p>
          <button class="btn btn-primary" type="submit">${mode === "register" ? "Создать аккаунт" : "Войти"}</button>
          <p class="muted small">План и история из браузера перенесутся в аккаунт.</p>
        </form>`;
    }
    app.innerHTML = `<div class="container page-head fade-in" style="text-align:center"><h1>Аккаунт</h1></div><div class="container"><div class="auth">${body}</div></div>`;

    $$("[data-mode]", app).forEach((b) => b.addEventListener("click", () => go(`/account?mode=${b.dataset.mode}`, { replace: true })));
    const lo = $("#logout");
    if (lo) lo.addEventListener("click", () => { Store.logout(); toast("Вы вышли из аккаунта"); });
    const f = $("#auth-form");
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#err"); err.textContent = "";
      const email = $("#email").value.trim(), password = $("#password").value;
      if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = "Проверьте email"; return; }
      if (password.length < 8) { err.textContent = "Пароль — минимум 8 символов"; return; }
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        if (mode === "register") {
          const name = $("#name").value.trim();
          if (name.length < 2) { err.textContent = "Укажите имя"; btn.disabled = false; return; }
          await Store.register(name, email, password);
          toast("Аккаунт создан");
        } else {
          await Store.login(email, password);
          toast("С возвращением!");
        }
        go("/workout");
      } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
    });
  }

  function viewNotFound() {
    document.title = "Страница не найдена | WorkHard";
    app.innerHTML = `<div class="container" style="padding:80px 0"><div class="empty"><h3>Страница не найдена</h3><p>Возможно, ссылка устарела.</p><a class="btn btn-primary" href="#/">На главную</a></div></div>`;
  }

  /* -------------------------------------------------------------- router */
  function parse() {
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, qs] = raw.split("?");
    return { parts: path.split("/").filter(Boolean), query: new URLSearchParams(qs || "") };
  }

  let skipScroll = false;
  function go(path, { replace = false, keepScroll = false } = {}) {
    skipScroll = keepScroll;
    if (replace) { history.replaceState(null, "", "#" + path); render(); }
    else location.hash = path;
  }

  function render() {
    const { parts, query } = parse();
    const [a, b] = parts;
    const y = window.scrollY;
    $("#tooltip").hidden = true;
    $$(".site-nav a").forEach((l) => l.classList.toggle("active",
      (l.dataset.nav === "home" && (!a || a === "muscle")) ||
      (l.dataset.nav === "exercises" && (a === "exercises" || a === "exercise")) ||
      (l.dataset.nav === "tools" && a === "tools") || l.dataset.nav === a));
    if (!a) viewHome();
    else if (a === "muscle") viewMuscle(b, query);
    else if (a === "exercise") viewExercise(b);
    else if (a === "exercises") viewExercises(query);
    else if (a === "tools") viewTools(b || "calories");
    else if (a === "workout") viewWorkout();
    else if (a === "account") viewAccount(query);
    else viewNotFound();
    window.scrollTo(0, skipScroll ? y : 0);
    skipScroll = false;
    const nav = $("#site-nav");
    nav.classList.remove("open"); $(".nav-toggle").setAttribute("aria-expanded", "false");
  }

  /* ------------------------------------------------------------- global */
  function updateChrome() {
    const n = Store.getWorkout().length;
    const badge = $("#workout-count");
    badge.textContent = n; badge.hidden = !n;
    const acc = $("#nav-account");
    acc.textContent = Store.user ? Store.user.name : "Войти";
    acc.hidden = !Store.apiAvailable && !Store.user;
    const st = $("#api-status");
    st.className = "api-status " + (Store.apiAvailable ? "on" : "off");
    st.querySelector("span").textContent = Store.apiAvailable ? "Сервер онлайн: аккаунты и синхронизация" : "Данные сохраняются в браузере";
  }

  // "В тренировку" buttons anywhere on the page
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    const id = b.dataset.add;
    const wasAdded = Store.has(id);
    await Store.toggle(id);
    b.outerHTML = addBtn(EX[id], b.classList.contains("btn-sm") ? "btn-sm" : "");
    toast(wasAdded ? "Убрано из тренировки" : "Добавлено в тренировку");
  });

  $(".nav-toggle").addEventListener("click", (e) => {
    const open = $("#site-nav").classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", open);
  });
  const year = $("#year");
  if (year) {
      year.textContent = "2023";
  }

  window.addEventListener("hashchange", render);
  Store.onChange(() => {
    updateChrome();
    const a = parse().parts[0];
    if (a === "workout" || a === "account") { skipScroll = true; render(); }
  });

  render();
  updateChrome();
  Store.init();
})();
