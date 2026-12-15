export const ACTION = Object.freeze({
    PING: "PING",
    START: "START",
    STOP: "STOP",
    STATUS: "STATUS",
    GET_CAPTURES: "GET_CAPTURES",
    CLEAR_CAPTURES: "CLEAR_CAPTURES",
    CHECK_ENGINE: "CHECK_ENGINE"
});

export const STATUS = Object.freeze({
    CAPTURING: "● Capturing",
    DISCONNECTED: "○ Disconnected",
    NO_TAB: "[Mimic] No active tab"
});

export const NO_RECEIVER =
    /Receiving end does not exist|Could not establish connection|message port closed/i;
