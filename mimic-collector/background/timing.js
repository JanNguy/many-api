export function pushEvent(entry, phase, timestamp) {
    const start = entry.request.startTimestamp;
    const wall = entry.request.wallTime;

    const wallTime =
        wall != null && start != null ? wall + (timestamp - start) : null;

    const offsetMs =
        start != null ? Math.round((timestamp - start) * 1000) : null;

    entry.chronology.push({ phase, timestamp, wallTime, offsetMs });
}

export function durationMs(start, end) {
    if (start == null || end == null) return null;
    return Math.round((end - start) * 1000);
}

export function buildTiming(entry, endTimestamp) {
    const start = entry.request.startTimestamp;
    const responseAt = entry.response?.responseTimestamp ?? null;

    return {
        startTimestamp: start,
        responseTimestamp: responseAt,
        endTimestamp: endTimestamp ?? null,
        ttfbMs: durationMs(start, responseAt),
        totalMs: durationMs(start, endTimestamp),
        cdp: entry.response?.timing ?? null
    };
}
