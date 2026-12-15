const captures = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message)
        .then(sendResponse)
        .catch((err) => sendResponse({ success: false, error: err.message }));

    return true;
});

function isAttached(tabId) {
    return chrome.debugger.getTargets().then((targets) =>
        targets.some((target) => target.tabId === tabId && target.attached)
    );
}

async function startCapture(tabId) {
    if (tabId === undefined) {
        return { success: false, error: "No tab to capture" };
    }

    try {
        await chrome.debugger.attach({ tabId }, "1.3");
    } catch (err) {
        if (!/already attached/i.test(err.message)) {
            return { success: false, error: err.message };
        }
    }

    try {
        await chrome.debugger.sendCommand({ tabId }, "Network.enable");
    } catch (err) {
        return { success: false, error: err.message };
    }

    if (!captures.has(tabId)) {
        captures.set(tabId, new Map());
    }

    return { success: true };
}

async function stopCapture(tabId) {
    try {
        await chrome.debugger.detach({ tabId });
    } catch (err) {
        if (!/not attached/i.test(err.message)) {
            return { success: false, error: err.message };
        }
    }

    captures.delete(tabId);
    return { success: true };
}

async function getStatus(tabId) {
    const active = tabId === undefined ? false : await isAttached(tabId);
    const requests = captures.get(tabId);

    return {
        active,
        count: requests ? requests.size : 0
    };
}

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
        default:
            return { success: false, error: `Unknown action: ${message.action}` };
    }
}

function registerDebuggerListeners() {
    chrome.debugger.onEvent.addListener((source, method, params) => {
        const tabId = source.tabId;
        if (tabId === undefined || !params) return;

        const requests = captures.get(tabId);
        if (!requests) return;

        if (method === "Network.requestWillBeSent") {
            requests.set(params.requestId, {
                requestId: params.requestId,
                url: params.request.url,
                method: params.request.method,
                headers: params.request.headers,
                type: params.type,
                timestamp: params.timestamp
            });
            return;
        }

        const entry = requests.get(params.requestId);
        if (!entry) return;

        if (method === "Network.responseReceived") {
            entry.status = params.response.status;
            entry.statusText = params.response.statusText;
            entry.mimeType = params.response.mimeType;
            entry.responseHeaders = params.response.headers;
            return;
        }

        if (method === "Network.loadingFinished") {
            chrome.debugger
                .sendCommand({ tabId }, "Network.getResponseBody", { requestId: params.requestId })
                .then((body) => {
                    entry.body = body.body;
                    entry.base64Encoded = body.base64Encoded;
                })
                .catch(() => {});
        }
    });

    chrome.debugger.onDetach.addListener((source) => {
        if (source.tabId !== undefined) {
            captures.delete(source.tabId);
        }
    });
}

try {
    registerDebuggerListeners();
} catch (err) {
    console.error("[Mimic] Failed to register debugger listeners:", err);
}
