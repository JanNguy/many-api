import { register } from "./registry.js";
import {
    ensureCapture,
    getEntry,
    isActive
} from "../captures.js";
import { getRequestPostData, getResponseBody } from "../debugger.js";
import { buildTiming, pushEvent } from "../timing.js";
import { updateBadge } from "../badge.js";
import { sendEvent } from "../engine.js";

function mergeHeaders(target, extra) {
    if (!extra) return target;
    return Object.assign(target || {}, extra);
}

register("Network.requestWillBeSent", (tabId, params) => {
    if (!isActive(tabId)) return;

    const requests = ensureCapture(tabId);

    const entry = {
        requestId: params.requestId,
        url: params.request.url,
        method: params.request.method,
        type: params.type,
        documentURL: params.documentURL,
        request: {
            headers: params.request.headers ?? {},
            postData: params.request.postData ?? null,
            hasPostData: params.request.hasPostData ?? false,
            startTimestamp: params.timestamp,
            wallTime: params.wallTime
        },
        response: null,
        pendingResponseHeaders: null,
        timing: null,
        chronology: [],
        failed: null
    };

    pushEvent(entry, "request", params.timestamp);
    requests.set(params.requestId, entry);
    updateBadge(tabId, requests.size);
});

register("Network.requestWillBeSentExtraInfo", (tabId, params) => {
    const entry = getEntry(tabId, params.requestId);
    if (!entry) return;

    entry.request.headers = mergeHeaders(entry.request.headers, params.headers);
});

register("Network.responseReceivedExtraInfo", (tabId, params) => {
    const entry = getEntry(tabId, params.requestId);
    if (!entry) return;

    entry.pendingResponseHeaders = mergeHeaders(
        entry.pendingResponseHeaders,
        params.headers
    );

    if (entry.response) {
        entry.response.headers = mergeHeaders(
            entry.response.headers,
            entry.pendingResponseHeaders
        );
        entry.pendingResponseHeaders = null;
    }
});

register("Network.responseReceived", (tabId, params) => {
    const entry = getEntry(tabId, params.requestId);
    if (!entry) return;

    const response = params.response;

    entry.response = {
        status: response.status,
        statusText: response.statusText,
        mimeType: response.mimeType,
        protocol: response.protocol,
        remoteIPAddress: response.remoteIPAddress,
        remotePort: response.remotePort,
        headers: mergeHeaders(response.headers, entry.pendingResponseHeaders),
        responseTimestamp: params.timestamp,
        timing: response.timing ?? null,
        encodedDataLength: null,
        body: null,
        base64Encoded: false
    };

    entry.pendingResponseHeaders = null;
    pushEvent(entry, "response", params.timestamp);
});

register("Network.loadingFinished", async (tabId, params) => {
    const entry = getEntry(tabId, params.requestId);
    if (!entry) return;

    pushEvent(entry, "finished", params.timestamp);

    if (entry.response) {
        entry.response.encodedDataLength = params.encodedDataLength ?? null;
    }

    entry.timing = buildTiming(entry, params.timestamp);

    try {
        const body = await getResponseBody(tabId, params.requestId);
        if (entry.response) {
            entry.response.body = body.body;
            entry.response.base64Encoded = body.base64Encoded;
        }
    } catch {
        // body unavailable (redirect, cache, etc.)
    }

    if (entry.request.hasPostData && entry.request.postData == null) {
        try {
            const post = await getRequestPostData(tabId, params.requestId);
            entry.request.postData = post.postData;
        } catch {
            // request body unavailable
        }
    }

    await sendEvent(entry);
});

register("Network.loadingFailed", async (tabId, params) => {
    const entry = getEntry(tabId, params.requestId);
    if (!entry) return;

    pushEvent(entry, "failed", params.timestamp);

    entry.failed = {
        errorText: params.errorText,
        canceled: params.canceled ?? false,
        blockedReason: params.blockedReason ?? null,
        timestamp: params.timestamp
    };

    entry.timing = buildTiming(entry, params.timestamp);

    await sendEvent(entry);
});
