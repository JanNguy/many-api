import { getHandler } from "./registry.js";
import "./network.js";
import { markActive } from "../captures.js";
import { clearBadge } from "../badge.js";

const seenMethods = new Set();

export function registerInterceptionListeners() {
    chrome.debugger.onEvent.addListener((source, method, params) => {
        const tabId = source.tabId;
        if (tabId === undefined || !params) return;

        if (!seenMethods.has(method)) {
            seenMethods.add(method);
            console.debug("[Mimic] onEvent:", method);
        }

        const handler = getHandler(method);
        if (!handler) return;

        Promise.resolve(handler(tabId, params)).catch((err) => {
            console.error(`[Mimic] Interception handler failed (${method}):`, err);
        });
    });

    chrome.debugger.onDetach.addListener((source) => {
        if (source.tabId !== undefined) {
            markActive(source.tabId, false);
            clearBadge(source.tabId);
        }
    });
}
