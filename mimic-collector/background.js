import { registerMessageRouter } from "./background/messaging.js";
import { registerInterceptionListeners } from "./background/interception/index.js";
import { resumeCaptures } from "./background/actions.js";

console.log("[Mimic] background script loaded");

try {
    registerMessageRouter();
    registerInterceptionListeners();
    resumeCaptures().catch((err) =>
        console.warn("[Mimic] resumeCaptures failed:", err)
    );
} catch (err) {
    console.error("[Mimic] Failed to initialize background:", err);
}
