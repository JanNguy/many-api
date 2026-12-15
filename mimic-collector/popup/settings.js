const STORAGE_KEY = "mimic.settings";

export const DEFAULT_SETTINGS = Object.freeze({
    types: {
        Document: true,
        XHR: true,
        Fetch: true,
        Script: true,
        Stylesheet: true,
        Image: true,
        Font: true,
        Media: true,
        Other: true
    },
    autoScroll: true,
    maxLogs: 200,
    clearOnStart: true
});

export const TYPE_OPTIONS = Object.keys(DEFAULT_SETTINGS.types);

export async function loadSettings() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    const saved = stored[STORAGE_KEY] ?? {};

    return {
        ...DEFAULT_SETTINGS,
        ...saved,
        types: { ...DEFAULT_SETTINGS.types, ...(saved.types ?? {}) }
    };
}

export async function saveSettings(settings) {
    await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}
