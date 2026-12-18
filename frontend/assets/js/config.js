/*
 * Runtime config.
 * apiUrl:
 *   "auto" – use the same origin when the site is served by the backend (uvicorn),
 *            fall back to browser storage everywhere else (GitHub Pages, file://).
 *   "https://your-api.onrender.com" – use a deployed backend from GitHub Pages.
 */
window.WH_CONFIG = {
  apiUrl: "auto",
};
