import { CATEGORY_ORDER } from "../shared/classification.js";
import {
    DEFAULT_ENGINE_URL,
    SETTINGS_KEY
} from "../shared/engine.js";

const STORAGE_KEY = SETTINGS_KEY;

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
    categories: Object.fromEntries(
        CATEGORY_ORDER.map((id) => [id, true])
    ),
    autoScroll: true,
    maxLogs: 200,
    clearOnStart: true,
    engineUrl: DEFAULT_ENGINE_URL
});

export const TYPE_OPTIONS = Object.keys(DEFAULT_SETTINGS.types);

export async function loadSettings() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    const saved = stored[STORAGE_KEY] ?? {};

    return {
        ...DEFAULT_SETTINGS,
        ...saved,
        types: { ...DEFAULT_SETTINGS.types, ...(saved.types ?? {}) },
        categories: {
            ...DEFAULT_SETTINGS.categories,
            ...(saved.categories ?? {})
        }
    };
}

export async function saveSettings(settings) {
    await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}
