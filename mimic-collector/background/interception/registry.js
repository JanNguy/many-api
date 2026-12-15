const handlers = new Map();

export function register(method, handler) {
    handlers.set(method, handler);
}

export function getHandler(method) {
    return handlers.get(method) ?? null;
}
