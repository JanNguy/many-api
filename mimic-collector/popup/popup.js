import { getDom } from "./core/dom.js";
import { createStatusView } from "./ui/status.js";
import { createLogsView } from "./ui/logsView.js";
import { createCategorySummary } from "./ui/categorySummary.js";
import { createSettingsView } from "./ui/settingsView.js";
import { createCaptureHandlers } from "./handlers/captureHandlers.js";
import { bindListeners } from "./listeners/index.js";
import { loadSettings } from "./settings.js";

async function main() {
    const dom = getDom();
    const statusView = createStatusView(dom.statusEl);

    const logsView = createLogsView({
        list: dom.logsList,
        empty: dom.logsEmpty,
        search: dom.logSearch
    });

    const categorySummary = createCategorySummary(dom.categorySummary);

    const settings = await loadSettings();
    const settingsView = createSettingsView(dom, settings, (next) =>
        logsView.applySettings(next)
    );

    settingsView.checkConnection().catch(() => {});

    const handlers = createCaptureHandlers({
        statusView,
        countEl: dom.countEl,
        dom,
        logsView,
        settingsView,
        categorySummary
    });

    bindListeners(dom, handlers);

    await handlers.init();
}

main().catch((err) => {
    const statusEl = document.getElementById("status");
    if (statusEl) {
        statusEl.textContent = `Error: ${err.message}`;
        statusEl.dataset.state = "error";
    }
});
