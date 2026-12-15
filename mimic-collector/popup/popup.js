const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const statusEl = document.getElementById("status");

if (!startBtn || !stopBtn || !statusEl)
    throw new Error("[Mimic] Required DOM elements missing");

const NO_RECEIVER = /Receiving end does not exist|Could not establish connection|message port closed/i;

let tabId;

function setStatus(text) {
    statusEl.textContent = text;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendToBackground(message, attempts = 6) {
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

async function getActiveTabId() {
    const tabs = await chrome.tabs.query({
        active: true,
        currentWindow: true
    });

    return tabs[0]?.id;
}

async function init() {
    tabId = await getActiveTabId();

    if (tabId === undefined) {
        setStatus("[Mimic] No active tab");
        return;
    }

    const result = await sendToBackground({
        action: "STATUS",
        tabId
    });

    setStatus(result?.active
        ? "● Capturing"
        : "○ Disconnected");
}

startBtn.addEventListener("click", async () => {
    if (tabId === undefined) {
        setStatus("Error: no active tab");
        return;
    }

    try {
        const result = await sendToBackground({
            action: "START",
            tabId
        });

        setStatus(result?.success
            ? "● Capturing"
            : `Error: ${result?.error ?? "unknown"}`);
    } catch (err) {
        setStatus(`Error: ${err.message}`);
    }
});

stopBtn.addEventListener("click", async () => {
    try {
        const result = await sendToBackground({
            action: "STOP",
            tabId
        });

        setStatus(result?.success === false
            ? `Error: ${result?.error ?? "unknown"}`
            : "○ Disconnected");
    } catch (err) {
        setStatus(`Error: ${err.message}`);
    }
});

init().catch((err) => setStatus(`Error: ${err.message}`));
