export function createStatusView(statusEl) {
    return {
        set(text, state = "idle") {
            statusEl.textContent = text;
            statusEl.dataset.state = state;
        }
    };
}
