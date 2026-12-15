import {
    DEFAULT_ENGINE_URL,
    SETTINGS_KEY,
    eventUrl,
    healthUrl,
    normalizeEngineUrl
} from "../shared/engine.js";

const VERIFY_TTL_MS = 15000;
const REQUEST_TIMEOUT_MS = 3000;
let verification = { url: null, ok: false, at: 0 };

export async function getEngineUrl() {
    const stored = await chrome.storage.local.get(SETTINGS_KEY);
    const saved = stored?.[SETTINGS_KEY]?.engineUrl ?? DEFAULT_ENGINE_URL;
    return normalizeEngineUrl(saved);
}

export async function checkEngine(engineUrl) {
    const base = engineUrl
        ? normalizeEngineUrl(engineUrl)
        : await getEngineUrl();

    try {
        const response = await fetch(healthUrl(base), {
            method: "GET",
            cache: "no-store",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const info = await response.json().catch(() => null);
        verification = { url: base, ok: true, at: Date.now() };
        console.log(`[Mimic] engine reachable at ${base}`);

        return {
            success: true,
            connected: true,
            engineUrl: base,
            info
        };
    } catch (err) {
        verification = { url: base, ok: false, at: Date.now() };
        console.warn(`[Mimic] engine health check failed at ${base}:`, err);

        return {
            success: false,
            connected: false,
            engineUrl: base,
            error: err?.message ?? "Engine unreachable"
        };
    }
}

async function isVerified(base) {
    if (
        verification.url === base &&
        verification.ok &&
        Date.now() - verification.at < VERIFY_TTL_MS
    ) {
        return true;
    }

    const result = await checkEngine(base);
    return result.success;
}

function buildPayload(entry) {
    const payload = { ...entry };
    delete payload.pendingResponseHeaders;

    return {
        ...payload,
        method: entry.method,
        url: entry.url,
        status: entry.response?.status ?? null
    };
}

export async function sendEvent(entry) {
    if (!entry?.url) return { success: false, error: "Invalid event" };

    const base = await getEngineUrl();

    if (!(await isVerified(base))) {
        return { success: false, error: `Engine unreachable at ${base}` };
    }

    try {
        const response = await fetch(eventUrl(base), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(buildPayload(entry)),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return {
            success: true,
            data: await response.json().catch(() => null)
        };
    } catch (err) {
        verification = { url: base, ok: false, at: Date.now() };
        const error = err?.message ?? "Send failed";
        console.warn(`[Mimic] failed to send event to ${base}:`, err);
        return { success: false, error };
    }
}
