const captures = new Map();
const activeTabs = new Set();
const STORAGE_KEY = "mimic.activeTabs";

export function ensureCapture(tabId) {
    let requests = captures.get(tabId);

    if (!requests) {
        requests = new Map();
        captures.set(tabId, requests);
    }

    return requests;
}

export function getRequests(tabId) {
    return captures.get(tabId);
}

export function getEntry(tabId, requestId) {
    return captures.get(tabId)?.get(requestId);
}

export function deleteCapture(tabId) {
    captures.delete(tabId);
}

export function clearRequests(tabId) {
    captures.get(tabId)?.clear();
}

export function countRequests(tabId) {
    return captures.get(tabId)?.size ?? 0;
}

export function listCaptures(tabId) {
    const requests = captures.get(tabId);
    return requests ? Array.from(requests.values()) : [];
}

export function isActive(tabId) {
    return activeTabs.has(tabId);
}

export function markActive(tabId, active) {
    if (active) {
        activeTabs.add(tabId);
    } else {
        activeTabs.delete(tabId);
    }
    persistActive();
}

export async function restoreActive() {
    try {
        const stored = await chrome.storage.session.get(STORAGE_KEY);
        const tabIds = stored[STORAGE_KEY] ?? [];

        for (const tabId of tabIds) {
            activeTabs.add(tabId);
            ensureCapture(tabId);
        }

        return tabIds;
    } catch (err) {
        console.warn("[Mimic] restoreActive failed:", err);
        return [];
    }
}

function persistActive() {
    if (!chrome.storage?.session) return;

    try {
        chrome.storage.session
            .set({ [STORAGE_KEY]: [...activeTabs] })
            .catch((err) => console.warn("[Mimic] persistActive failed:", err));
    } catch (err) {
        console.warn("[Mimic] persistActive failed:", err);
    }
}
