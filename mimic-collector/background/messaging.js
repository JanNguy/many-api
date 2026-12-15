import {
    clearCaptures,
    getCaptures,
    getStatus,
    startCapture,
    stopCapture
} from "./actions.js";
import { checkEngine } from "./engine.js";

async function handleMessage(message) {
    switch (message.action) {
        case "PING":
            return { success: true };
        case "START":
            return startCapture(message.tabId);
        case "STOP":
            return stopCapture(message.tabId);
        case "STATUS":
            return getStatus(message.tabId);
        case "GET_CAPTURES":
            return getCaptures(message.tabId);
        case "CLEAR_CAPTURES":
            return clearCaptures(message.tabId);
        case "CHECK_ENGINE":
            return checkEngine(message.engineUrl);
        default:
            return { success: false, error: `Unknown action: ${message.action}` };
    }
}

export function registerMessageRouter() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        handleMessage(message)
            .then(sendResponse)
            .catch((err) => sendResponse({ success: false, error: err.message }));

        return true;
    });
}
