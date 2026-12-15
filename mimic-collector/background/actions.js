import {
    attach,
    detach,
    enableNetwork,
    isAttached
} from "./debugger.js";
import {
    clearRequests,
    countRequests,
    deleteCapture,
    ensureCapture,
    listCaptures,
    markActive,
    restoreActive
} from "./captures.js";
import { clearBadge, updateBadge } from "./badge.js";

export async function startCapture(tabId) {
    if (tabId === undefined) {
        return { success: false, error: "No tab to capture" };
    }

    ensureCapture(tabId);
    markActive(tabId, true);

    try {
        await attach(tabId);
    } catch (err) {
        markActive(tabId, false);
        deleteCapture(tabId);
        return { success: false, error: err.message };
    }

    try {
        await enableNetwork(tabId);
    } catch (err) {
        markActive(tabId, false);
        deleteCapture(tabId);
        return { success: false, error: err.message };
    }

    console.log(`[Mimic] capture started on tab ${tabId}`);
    return { success: true };
}

export async function stopCapture(tabId) {
    if (tabId === undefined) {
        return { success: false, error: "No tab to stop" };
    }

    try {
        await detach(tabId);
    } catch (err) {
        return { success: false, error: err.message };
    }

    markActive(tabId, false);
    clearBadge(tabId);

    console.log(`[Mimic] capture stopped on tab ${tabId}`);
    return { success: true };
}

export async function getStatus(tabId) {
    const active = tabId === undefined ? false : await isAttached(tabId);
    const count = tabId === undefined ? 0 : countRequests(tabId);

    return { active, count };
}

export function getCaptures(tabId) {
    if (tabId === undefined) {
        return { success: false, error: "No tab", captures: [] };
    }

    return { success: true, captures: listCaptures(tabId) };
}

export function clearCaptures(tabId) {
    if (tabId === undefined) {
        return { success: false, error: "No tab" };
    }

    clearRequests(tabId);
    clearBadge(tabId);

    return { success: true };
}

export async function resumeCaptures() {
    const tabIds = await restoreActive();

    for (const tabId of tabIds) {
        const attached = await isAttached(tabId).catch(() => false);

        if (!attached) {
            markActive(tabId, false);
            deleteCapture(tabId);
            clearBadge(tabId);
            continue;
        }

        try {
            await enableNetwork(tabId);
            updateBadge(tabId, countRequests(tabId));
        } catch (err) {
            console.warn(`[Mimic] resume failed on tab ${tabId}:`, err);
        }
    }

    if (tabIds.length) {
        console.log(`[Mimic] resumed ${tabIds.length} active capture(s)`);
    }

    return tabIds;
}
