import { classify } from "../../shared/classification.js";

const MAX_BODY_PREVIEW = 2000;function shortUrl(url) {
    try {
        const parsed = new URL(url);
        return `${parsed.host}${parsed.pathname}${parsed.search}`;
    } catch {
        return url;
    }
}

function formatClock(wallSeconds) {
    if (wallSeconds == null) return "";

    const date = new Date(wallSeconds * 1000);
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    const ss = String(date.getSeconds()).padStart(2, "0");
    const ms = String(date.getMilliseconds()).padStart(3, "0");

    return `${hh}:${mm}:${ss}.${ms}`;
}

function sortKey(capture) {
    return (
        capture.request?.startTimestamp ??
        capture.request?.wallTime ??
        0
    );
}

function span(className, text = "") {
    const el = document.createElement("span");
    el.className = className;
    el.textContent = text;
    return el;
}

function statusClass(status) {
    if (status >= 500) return "error";
    if (status >= 400) return "warn";
    if (status >= 300) return "redirect";
    if (status >= 200) return "ok";
    return "info";
}

function truncate(text) {
    return text.length > MAX_BODY_PREVIEW
        ? `${text.slice(0, MAX_BODY_PREVIEW)}\n…(tronqué)`
        : text;
}

class LogEntry {
    constructor(capture) {
        this.capture = capture;
        this.built = false;

        this.el = document.createElement("details");
        this.el.className = "log";

        const summary = document.createElement("summary");
        this.clockEl = span("log-clock", formatClock(capture.request?.wallTime));
        this.methodEl = span("log-method", capture.method);
        this.statusEl = span("log-status");
        this.catEl = span("log-cat");
        this.urlEl = span("log-url", shortUrl(capture.url));
        this.timeEl = span("log-time");
        summary.append(
            this.clockEl,
            this.methodEl,
            this.statusEl,
            this.catEl,
            this.urlEl,
            this.timeEl
        );

        this.detailEl = document.createElement("div");
        this.detailEl.className = "log-detail";

        this.el.append(summary, this.detailEl);
        this.el.addEventListener("toggle", () => {
            if (this.el.open && !this.built) {
                this.detailEl.append(buildDetail(this.capture));
                this.built = true;
            }
        });

        this.signature = this.computeSignature();
        this.updateMeta();
    }

    computeSignature() {
        const { response, failed } = this.capture;
        const hasBody = response?.body != null ? 1 : 0;
        return `${response?.status ?? "none"}:${hasBody}:${failed ? 1 : 0}`;
    }

    update(capture) {
        this.capture = capture;
        this.clockEl.textContent = formatClock(capture.request?.wallTime);
        this.methodEl.textContent = capture.method;
        this.urlEl.textContent = shortUrl(capture.url);
        this.updateMeta();

        const signature = this.computeSignature();
        if (this.built && this.el.open && signature !== this.signature) {
            this.detailEl.textContent = "";
            this.detailEl.append(buildDetail(capture));
        }
        this.signature = signature;
    }

    updateMeta() {
        const { response, failed, timing } = this.capture;

        if (response) {
            this.statusEl.textContent = String(response.status);
            this.statusEl.dataset.status = statusClass(response.status);
        } else if (failed) {
            this.statusEl.textContent = "ERR";
            this.statusEl.dataset.status = "error";
        } else {
            this.statusEl.textContent = "…";
            this.statusEl.dataset.status = "pending";
        }

        const category = classify(this.capture);
        this.catEl.textContent = category.label;
        this.catEl.dataset.cat = category.id;
        this.catEl.title = `${category.decisionLabel} — ${category.reason}`;

        this.timeEl.textContent =
            timing?.totalMs != null ? `${timing.totalMs} ms` : "";
    }
}

function buildDetail(capture) {
    const fragment = document.createDocumentFragment();
    fragment.append(
        metaBlock(capture),
        headersBlock("Request headers", capture.request?.headers),
        capture.response
            ? headersBlock("Response headers", capture.response.headers)
            : emptyBlock("Response", "Pas encore de réponse."),
        bodyBlock(capture)
    );
    return fragment;
}

function metaBlock(capture) {
    const wrap = document.createElement("div");
    wrap.className = "detail-block";

    const title = document.createElement("div");
    title.className = "detail-title";
    title.textContent = capture.url;

    const timing = document.createElement("div");
    timing.className = "detail-meta";
    timing.textContent = [
        `type: ${capture.type ?? "?"}`,
        `ttfb: ${capture.timing?.ttfbMs ?? "—"} ms`,
        `total: ${capture.timing?.totalMs ?? "—"} ms`
    ].join("  ·  ");

    const category = classify(capture);
    const classification = document.createElement("div");
    classification.className = "detail-meta";
    classification.textContent = `classification: ${category.label} — ${category.decisionLabel} (${category.reason})`;

    wrap.append(title, timing, classification);

    const phases = capture.chronology ?? [];
    if (phases.length) {
        const line = document.createElement("div");
        line.className = "detail-meta";
        line.textContent = phases
            .map((phase) => `${phase.phase} +${phase.offsetMs ?? "?"}ms`)
            .join("  →  ");
        wrap.append(line);
    }

    return wrap;
}

function headersBlock(titleText, headers) {
    const wrap = document.createElement("div");
    wrap.className = "detail-block";

    const title = document.createElement("div");
    title.className = "detail-title";
    title.textContent = titleText;

    const pre = document.createElement("pre");
    pre.textContent =
        headers && Object.keys(headers).length
            ? Object.entries(headers)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join("\n")
            : "(vide)";

    wrap.append(title, pre);
    return wrap;
}

function emptyBlock(titleText, text) {
    const wrap = document.createElement("div");
    wrap.className = "detail-block";

    const title = document.createElement("div");
    title.className = "detail-title";
    title.textContent = titleText;

    const meta = document.createElement("p");
    meta.className = "detail-meta";
    meta.textContent = text;

    wrap.append(title, meta);
    return wrap;
}

function bodyBlock(capture) {
    const wrap = document.createElement("div");
    wrap.className = "detail-block";

    const title = document.createElement("div");
    title.className = "detail-title";
    title.textContent = "Body";

    const pre = document.createElement("pre");
    const body = capture.response?.body;

    if (body == null) {
        pre.textContent = capture.request?.postData
            ? truncate(capture.request.postData)
            : "(pas de body)";
    } else if (capture.response?.base64Encoded) {
        pre.textContent = `[base64] ${truncate(body)}`;
    } else {
        pre.textContent = truncate(body);
    }

    wrap.append(title, pre);
    return wrap;
}

export function createLogsView(elements) {
    const entries = new Map();
    const order = [];
    let settings = null;
    let search = "";

    elements.search.addEventListener("input", () => {
        search = elements.search.value.trim().toLowerCase();
        applyVisibility();
    });

    return { render, applySettings, clear };

    function render(captures, currentSettings) {
        settings = currentSettings;

        const sorted = [...captures].sort((a, b) => sortKey(a) - sortKey(b));

        for (const capture of sorted) {
            const existing = entries.get(capture.requestId);

            if (existing) {
                existing.update(capture);
                continue;
            }

            const entry = new LogEntry(capture);
            entries.set(capture.requestId, entry);
            insertOrdered(capture.requestId, entry);
        }

        prune();
        applyVisibility();

        if (settings.autoScroll) {
            elements.list.scrollTop = elements.list.scrollHeight;
        }
    }

    function insertOrdered(id, entry) {
        const key = sortKey(entry.capture);
        let index = order.length;

        while (index > 0) {
            const previous = entries.get(order[index - 1]);
            if (previous && sortKey(previous.capture) <= key) break;
            index--;
        }

        const refEl =
            index < order.length
                ? entries.get(order[index])?.el ?? null
                : null;

        order.splice(index, 0, id);
        elements.list.insertBefore(entry.el, refEl);
    }

    function applySettings(next) {
        settings = next;
        if (settings) prune();
        applyVisibility();
    }

    function clear() {
        for (const entry of entries.values()) {
            entry.el.remove();
        }
        entries.clear();
        order.length = 0;
        applyVisibility();
    }

    function prune() {
        while (order.length > settings.maxLogs) {
            const id = order.shift();
            const entry = entries.get(id);
            if (entry) {
                entry.el.remove();
                entries.delete(id);
            }
        }
    }

    function applyVisibility() {
        let visible = 0;

        for (const id of order) {
            const entry = entries.get(id);
            if (!entry) continue;

            const show = isVisible(entry.capture);
            entry.el.hidden = !show;
            if (show) visible++;
        }

        elements.empty.hidden = visible > 0;
    }

    function isVisible(capture) {
        const category = classify(capture);

        if (settings) {
            if (settings.categories?.[category.id] === false) {
                return false;
            }

            if (settings.types?.[capture.type] === false) {
                return false;
            }
        }

        if (!search) return true;

        return `${capture.method} ${capture.url}`.toLowerCase().includes(search);
    }
}
