import { STATUS } from "../constants.js";
import { getActiveTabId } from "../core/tabs.js";
import { getTabId, setTabId } from "../state.js";
import * as capture from "../services/captureService.js";

const POLL_INTERVAL_MS = 1000;

export function createCaptureHandlers({
    statusView,
    countEl,
    dom,
    logsView,
    settingsView,
    categorySummary
}) {
    let pollTimer = null;
    let capturing = false;

    const settings = () => settingsView.get();

    async function init() {
        const tabId = await getActiveTabId();
        setTabId(tabId);

        if (tabId === undefined) {
            statusView.set(STATUS.NO_TAB, "idle");
            setControls(false);
            return;
        }

        const result = await capture.getStatus(tabId);
        capturing = Boolean(result?.active);
        statusView.set(
            capturing ? STATUS.CAPTURING : STATUS.DISCONNECTED,
            capturing ? "capturing" : "idle"
        );
        setControls(capturing);

        await refresh();
        if (capturing) startPolling();
    }

    async function onStart() {
        const tabId = getTabId();

        if (tabId === undefined) {
            statusView.set("Error: no active tab", "error");
            return;
        }

        try {
            if (settings().clearOnStart) {
                await capture.clearCaptures(tabId);
                logsView.clear();
            }

            const result = await capture.startCapture(tabId);

            if (!result?.success) {
                statusView.set(`Error: ${result?.error ?? "unknown"}`, "error");
                return;
            }

            capturing = true;
            statusView.set(STATUS.CAPTURING, "capturing");
            setControls(true);
            startPolling();
            await refresh();
        } catch (err) {
            statusView.set(`Error: ${err.message}`, "error");
        }
    }

    async function onStop() {
        try {
            const result = await capture.stopCapture(getTabId());

            if (result?.success === false) {
                statusView.set(`Error: ${result?.error ?? "unknown"}`, "error");
                return;
            }

            capturing = false;
            statusView.set(STATUS.DISCONNECTED, "idle");
            setControls(false);
            stopPolling();
            await refresh();
        } catch (err) {
            statusView.set(`Error: ${err.message}`, "error");
        }
    }

    async function onClear() {
        const tabId = getTabId();

        if (tabId !== undefined) {
            try {
                await capture.clearCaptures(tabId);
            } catch (err) {
                console.warn("[Mimic] clear failed:", err);
            }
        }

        logsView.clear();
        categorySummary.update([]);
        countEl.textContent = "0 req";
    }

    async function refresh() {
        const tabId = getTabId();
        if (tabId === undefined) return;

        try {
            const result = await capture.getCaptures(tabId);

            if (result?.success === false) {
                console.warn("[Mimic] captures unavailable:", result.error);
                return;
            }

            const captures = result?.captures ?? [];

            countEl.textContent = `${captures.length} req`;
            categorySummary.update(captures);
            logsView.render(captures, settings());
        } catch (err) {
            console.warn("[Mimic] refresh failed:", err);
        }
    }

    function startPolling() {
        stopPolling();
        pollTimer = setInterval(refresh, POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollTimer != null) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    function setControls(active) {
        dom.startBtn.disabled = active;
        dom.stopBtn.disabled = !active;
    }

    return { init, onStart, onStop, onClear };
}
