export const SETTINGS_KEY = "mimic.settings";
export const DEFAULT_ENGINE_URL = "http://127.0.0.1:8765";

export function normalizeEngineUrl(value) {
    const raw = String(value ?? "").trim();

    if (!raw) return DEFAULT_ENGINE_URL;

    return raw.replace(/\/+$/, "");
}

export function healthUrl(engineUrl) {
    return `${normalizeEngineUrl(engineUrl)}/health`;
}

export function eventUrl(engineUrl) {
    return `${normalizeEngineUrl(engineUrl)}/api/v1/event`;
}
