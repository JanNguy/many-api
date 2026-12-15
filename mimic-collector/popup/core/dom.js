function byId(id) {
    return document.getElementById(id);
}

export function getDom() {
    const elements = {
        statusEl: byId("status"),
        countEl: byId("count"),
        startBtn: byId("start"),
        stopBtn: byId("stop"),
        typeFilters: byId("type-filters"),
        categoryFilters: byId("category-filters"),
        categorySummary: byId("category-summary"),
        engineUrlEl: byId("setting-engine-url"),
        engineTestBtn: byId("engine-test"),
        engineStatusEl: byId("engine-status"),
        autoScrollEl: byId("setting-autoscroll"),
        maxLogsEl: byId("setting-maxlogs"),
        clearOnStartEl: byId("setting-clear"),
        logsList: byId("logs"),
        logsEmpty: byId("logs-empty"),
        logSearch: byId("log-search"),
        clearLogsBtn: byId("clear-logs")
    };

    const missing = Object.entries(elements)
        .filter(([, el]) => !el)
        .map(([key]) => key);

    if (missing.length) {
        throw new Error(`[Mimic] Missing DOM elements: ${missing.join(", ")}`);
    }

    return elements;
}
