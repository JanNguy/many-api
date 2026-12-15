export async function isAttached(tabId) {
    const targets = await chrome.debugger.getTargets();
    return targets.some(
        (target) => target.tabId === tabId && target.attached
    );
}

export async function attach(tabId) {
    try {
        await chrome.debugger.attach({ tabId }, "1.3");
    } catch (err) {
        if (!/already attached/i.test(err.message)) {
            throw err;
        }
    }
}

export async function detach(tabId) {
    try {
        await chrome.debugger.detach({ tabId });
    } catch (err) {
        if (!/not attached/i.test(err.message)) {
            throw err;
        }
    }
}

export async function sendCommand(tabId, method, params) {
    return chrome.debugger.sendCommand({ tabId }, method, params);
}

export async function enableNetwork(tabId) {
    return sendCommand(tabId, "Network.enable");
}

export async function getResponseBody(tabId, requestId) {
    return sendCommand(tabId, "Network.getResponseBody", { requestId });
}

export async function getRequestPostData(tabId, requestId) {
    return sendCommand(tabId, "Network.getRequestPostData", { requestId });
}
