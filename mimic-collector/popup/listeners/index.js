export function bindListeners(dom, handlers) {
    dom.startBtn.addEventListener("click", handlers.onStart);
    dom.stopBtn.addEventListener("click", handlers.onStop);
    dom.clearLogsBtn.addEventListener("click", handlers.onClear);
}
