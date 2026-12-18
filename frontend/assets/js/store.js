/*
 * WorkHard data store.
 * - "api" mode: backend is reachable; signed-in users get their plan and history synced to SQLite.
 * - "local" mode: everything lives in localStorage (GitHub Pages, opened from disk, server down).
 * Guests in api mode also use localStorage until they sign in; on sign-in the local plan is merged.
 */
(function () {
  "use strict";

  const LS = {
    token: "wh.token",
    user: "wh.user",
    workout: "wh.workout",
    history: "wh.history",
  };
  const listeners = new Set();

  const read = (k, fallback) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const remove = (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };

  const state = {
    apiBase: null,
    apiAvailable: false,
    token: read(LS.token, null),
    user: read(LS.user, null),
    workout: read(LS.workout, []),
    history: read(LS.history, []),
  };

  function resolveBase() {
    const cfg = (window.WH_CONFIG && window.WH_CONFIG.apiUrl) || "auto";
    if (cfg !== "auto") return cfg.replace(/\/$/, "");
    const { protocol, hostname } = location;
    if (!/^https?:$/.test(protocol) || hostname.endsWith("github.io")) return null;
    return ""; // same origin
  }

  async function request(path, { method = "GET", body, auth = true, timeout = 8000 } = {}) {
    if (state.apiBase === null) throw new Error("Сервер не настроен");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;
    try {
      const res = await fetch(state.apiBase + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctrl.signal,
      });
      const data = res.status === 204 ? null : await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data && (typeof data.detail === "string" ? data.detail : data.detail && data.detail[0] && data.detail[0].msg);
        const err = new Error(msg || `Ошибка ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return data;
    } finally {
      clearTimeout(t);
    }
  }

  const synced = () => state.apiAvailable && !!state.token;
  const emit = () => listeners.forEach((fn) => fn(Store));

  function persistLocal() {
    write(LS.workout, state.workout);
    write(LS.history, state.history);
  }

  async function pull() {
    const [w, h] = await Promise.all([request("/api/workout"), request("/api/history")]);
    state.workout = w.items.map((i) => ({ id: i.exercise_id, done: i.done }));
    state.history = h;
  }

  async function pushWorkout() {
    if (!synced()) return;
    await request("/api/workout", {
      method: "PUT",
      body: { items: state.workout.map((i) => ({ exercise_id: i.id, done: !!i.done })) },
    });
  }

  function setSession(token, user) {
    state.token = token; state.user = user;
    if (token) { write(LS.token, token); write(LS.user, user); } else { remove(LS.token); remove(LS.user); }
  }

  const Store = {
    get mode() { return state.apiAvailable ? "api" : "local"; },
    get apiAvailable() { return state.apiAvailable; },
    get user() { return state.token ? state.user : null; },
    get synced() { return synced(); },

    async init() {
      state.apiBase = resolveBase();
      if (state.apiBase !== null) {
        try {
          await request("/api/health", { auth: false, timeout: 2500 });
          state.apiAvailable = true;
        } catch { state.apiAvailable = false; }
      }
      if (synced()) {
        try {
          state.user = await request("/api/auth/me");
          write(LS.user, state.user);
          await pull();
        } catch (e) {
          if (e.status === 401) setSession(null, null);
        }
      }
      emit();
    },

    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    /* ------------------------------------------------------------ workout */
    getWorkout() { return state.workout.slice(); },
    has(id) { return state.workout.some((i) => i.id === id); },

    async setWorkout(items) {
      state.workout = items;
      if (synced()) { try { await pushWorkout(); } catch { /* keep local copy */ } }
      else persistLocal();
      emit();
    },
    toggle(id) {
      const items = this.has(id) ? state.workout.filter((i) => i.id !== id) : [...state.workout, { id, done: false }];
      return this.setWorkout(items);
    },

    /* ------------------------------------------------------------ history */
    getHistory() { return state.history.slice(); },
    async finishWorkout() {
      const total = state.workout.length;
      const completed = state.workout.filter((i) => i.done).length;
      const entry = { date: new Date().toISOString(), exercises: state.workout.map((i) => i.id), completed, total };
      if (synced()) {
        const saved = await request("/api/history", { method: "POST", body: entry });
        state.history = [saved, ...state.history];
      } else {
        state.history = [{ id: Date.now(), ...entry }, ...state.history].slice(0, 200);
      }
      await this.setWorkout(state.workout.map((i) => ({ ...i, done: false })));
      return entry;
    },

    /* --------------------------------------------------------------- auth */
    async register(name, email, password) {
      const res = await request("/api/auth/register", { method: "POST", body: { name, email, password }, auth: false });
      await this._afterAuth(res);
    },
    async login(email, password) {
      const res = await request("/api/auth/login", { method: "POST", body: { email, password }, auth: false });
      await this._afterAuth(res);
    },
    async _afterAuth(res) {
      const localPlan = state.workout.slice();
      const localHistory = state.history.slice();
      setSession(res.token, res.user);
      await pull();
      // merge guest data into the account on first sign-in
      if (!state.workout.length && localPlan.length) { state.workout = localPlan; await pushWorkout(); }
      if (!state.history.length && localHistory.length) {
        for (const h of localHistory.slice().reverse()) {
          await request("/api/history", { method: "POST", body: { date: h.date, exercises: h.exercises, completed: h.completed, total: h.total } });
        }
        state.history = await request("/api/history");
      }
      emit();
    },
    logout() {
      setSession(null, null);
      state.workout = read(LS.workout, []);
      state.history = read(LS.history, []);
      emit();
    },
  };

  window.Store = Store;
})();
