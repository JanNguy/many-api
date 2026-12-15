const BADGE_COLOR = "#2563eb";

export function updateBadge(tabId, count) {
    if (tabId === undefined || !chrome.action) return;

    const text = count > 0 ? String(count) : "";

    chrome.action
        .setBadgeText({ tabId, text })
        .catch?.(() => {});
    chrome.action
        .setBadgeBackgroundColor({ tabId, color: BADGE_COLOR })
        .catch?.(() => {});
}

export function clearBadge(tabId) {
    if (tabId === undefined || !chrome.action) return;

    chrome.action
        .setBadgeText({ tabId, text: "" })
        .catch?.(() => {});
}
