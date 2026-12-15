import { DEFAULT_SETTINGS, saveSettings, TYPE_OPTIONS } from "../settings.js";
import {
    CATEGORIES,
    CATEGORY_ORDER
} from "../../shared/classification.js";
import { normalizeEngineUrl } from "../../shared/engine.js";
import { checkEngine } from "../services/engineService.js";

export function createSettingsView(elements, initial, onChange) {
    let settings = initial;

    renderTypes();
    renderCategories();
    syncInputs();
    bindControls();

    return { get: () => settings, checkConnection };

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

    function renderCategories() {
        elements.categoryFilters.textContent = "";

        for (const id of CATEGORY_ORDER) {
            const category = CATEGORIES[id];

            const label = document.createElement("label");
            label.className = "chip chip-cat";
            label.dataset.cat = id;
            label.title = `${category.decisionLabel} — ${category.description}`;

            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = id;
            input.checked = settings.categories[id] !== false;

            input.addEventListener("change", () => {
                settings = {
                    ...settings,
                    categories: {
                        ...settings.categories,
                        [id]: input.checked
                    }
                };
                persist();
            });

            const text = document.createElement("span");
            text.textContent = category.label;

            label.append(input, text);
            elements.categoryFilters.append(label);
        }
    }

    function syncInputs() {
        elements.engineUrlEl.value = settings.engineUrl;
        elements.autoScrollEl.checked = settings.autoScroll;
        elements.maxLogsEl.value = String(settings.maxLogs);
        elements.clearOnStartEl.checked = settings.clearOnStart;
    }

    function bindControls() {
        elements.engineUrlEl.addEventListener("change", () => {
            settings = {
                ...settings,
                engineUrl: normalizeEngineUrl(elements.engineUrlEl.value)
            };
            elements.engineUrlEl.value = settings.engineUrl;
            persist();
            checkConnection().catch(() => {});
        });

        elements.engineTestBtn.addEventListener("click", () => {
            checkConnection().catch(() => {});
        });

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

    function setEngineStatus(text, state) {
        elements.engineStatusEl.textContent = text;
        elements.engineStatusEl.dataset.state = state;
    }

    async function checkConnection() {
        setEngineStatus("Vérification de la connexion…", "pending");

        const result = await checkEngine(settings.engineUrl);

        if (result?.success) {
            const name = result.info?.name ?? "Mimic";
            const version = result.info?.version ? ` v${result.info.version}` : "";
            setEngineStatus(`● Connecté — ${name}${version}`, "ok");
        } else {
            setEngineStatus(
                `○ Déconnecté — ${result?.error ?? "engine inaccessible"}`,
                "error"
            );
        }

        return result;
    }

    function persist() {
        saveSettings(settings).catch(() => {});
        onChange?.(settings);
    }
}
