import { ACTION } from "../constants.js";
import { sendToBackground } from "../core/messaging.js";
import { healthUrl, normalizeEngineUrl } from "../../shared/engine.js";

const TIMEOUT_MS = 3000;

export async function checkEngine(engineUrl) {
    const base = normalizeEngineUrl(engineUrl);
    let backgroundError;

    try {
        const result = await sendToBackground({
            action: ACTION.CHECK_ENGINE,
            engineUrl: base
        });

        if (result?.success) return result;

        backgroundError = result?.error ?? "engine inaccessible";
    } catch (err) {
        backgroundError = err?.message ?? "background inaccessible";
    }

    try {
        const response = await fetch(healthUrl(base), {
            method: "GET",
            cache: "no-store",
            signal: AbortSignal.timeout(TIMEOUT_MS)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const info = await response.json().catch(() => null);

        return {
            success: true,
            connected: true,
            engineUrl: base,
            info
        };
    } catch (err) {
        return {
            success: false,
            connected: false,
            engineUrl: base,
            error: `${backgroundError} / ${err?.message ?? "Failed to fetch"}`
        };
    }
}
