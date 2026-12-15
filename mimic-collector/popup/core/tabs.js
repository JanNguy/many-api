export async function getActiveTabId() {
    const [active] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true
    });

    if (active?.id !== undefined) {
        return active.id;
    }

    const [fallback] = await chrome.tabs.query({
        active: true,
        currentWindow: true
    });

    return fallback?.id;
}
