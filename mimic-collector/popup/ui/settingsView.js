import { DEFAULT_SETTINGS, saveSettings, TYPE_OPTIONS } from "../settings.js";

export function createSettingsView(elements, initial, onChange) {
    let settings = initial;

    renderTypes();
    syncInputs();
    bindControls();

    return { get: () => settings };

    function renderTypes() {
        elements.typeFilters.textContent = "";

        for (const type of TYPE_OPTIONS) {
            const label = document.createElement("label");
            label.className = "chip";

            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = type;
            input.checked = settings.types[type] !== false;

            input.addEventListener("change", () => {
                settings = {
                    ...settings,
                    types: { ...settings.types, [type]: input.checked }
                };
                persist();
            });

            const text = document.createElement("span");
            text.textContent = type;

            label.append(input, text);
            elements.typeFilters.append(label);
        }
    }

    function syncInputs() {
        elements.autoScrollEl.checked = settings.autoScroll;
        elements.maxLogsEl.value = String(settings.maxLogs);
        elements.clearOnStartEl.checked = settings.clearOnStart;
    }

    function bindControls() {
        elements.autoScrollEl.addEventListener("change", () => {
            settings = { ...settings, autoScroll: elements.autoScrollEl.checked };
            persist();
        });

        elements.maxLogsEl.addEventListener("change", () => {
            const value = Number(elements.maxLogsEl.value);
            settings = {
                ...settings,
                maxLogs: Number.isFinite(value)
                    ? Math.min(1000, Math.max(10, Math.round(value)))
                    : DEFAULT_SETTINGS.maxLogs
            };
            elements.maxLogsEl.value = String(settings.maxLogs);
            persist();
        });

        elements.clearOnStartEl.addEventListener("change", () => {
            settings = {
                ...settings,
                clearOnStart: elements.clearOnStartEl.checked
            };
            persist();
        });
    }

    function persist() {
        saveSettings(settings).catch(() => {});
        onChange?.(settings);
    }
}
