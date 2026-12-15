import { ACTION } from "../constants.js";
import { sendToBackground } from "../core/messaging.js";

export function startCapture(tabId) {
    return sendToBackground({ action: ACTION.START, tabId });
}

export function stopCapture(tabId) {
    return sendToBackground({ action: ACTION.STOP, tabId });
}

export function getStatus(tabId) {
    return sendToBackground({ action: ACTION.STATUS, tabId });
}

export function getCaptures(tabId) {
    return sendToBackground({ action: ACTION.GET_CAPTURES, tabId });
}

export function clearCaptures(tabId) {
    return sendToBackground({ action: ACTION.CLEAR_CAPTURES, tabId });
}
