import { NO_RECEIVER } from "../constants.js";
import { sleep } from "../utils/async.js";

export async function sendToBackground(message, attempts = 6) {
    let lastError;

    for (let attempt = 0; attempt < attempts; attempt++) {
        try {
            return await chrome.runtime.sendMessage(message);
        } catch (err) {
            lastError = err;
            const text = String(err?.message ?? err);

            if (!NO_RECEIVER.test(text) || attempt === attempts - 1) {
                throw err;
            }

            await sleep(50 * (attempt + 1));
        }
    }

    throw lastError;
}
