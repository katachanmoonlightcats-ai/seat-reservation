const API_BASE = "https://seat-reservation-api.mykaraoke-app.workers.dev";

function apiURL(path) {
  if (API_BASE.includes("YOUR-WORKER"))
    throw Error("config.js に Worker URL を設定してください");
  return API_BASE.replace(/\/$/, "") + path;
}