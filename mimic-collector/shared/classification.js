export const CATEGORIES = {
    api: {
        id: "api",
        label: "API",
        decision: "analyze",
        decisionLabel: "À analyser",
        description: "application/json, XHR, Fetch, endpoints API."
    },
    documents: {
        id: "documents",
        label: "Documents",
        decision: "ignore",
        decisionLabel: "Ignorer pour l'inférence",
        description: "HTML, navigation, documents."
    },
    assets: {
        id: "assets",
        label: "Assets",
        decision: "ignore",
        decisionLabel: "Ignorer pour l'inférence",
        description: "CSS, JS, images, fonts, SVG."
    },
    thirdParty: {
        id: "thirdParty",
        label: "Third-party",
        decision: "classify",
        decisionLabel: "À classifier",
        description: "Analytics, publicités, trackers."
    },
    failed: {
        id: "failed",
        label: "Failed",
        decision: "keep",
        decisionLabel: "À conserver",
        description: "Requêtes échouées, erreurs réseau."
    }
};

export const CATEGORY_ORDER = [
    "api",
    "documents",
    "assets",
    "thirdParty",
    "failed"
];

const DOCUMENT_TYPES = new Set(["Document"]);
const ASSET_TYPES = new Set([
    "Script",
    "Stylesheet",
    "Image",
    "Font",
    "Media",
    "Manifest",
    "TextTrack"
]);
const API_TYPES = new Set([
    "XHR",
    "Fetch",
    "EventSource",
    "WebSocket",
    "Ping",
    "Preflight"
]);

const TRACKER_HOSTS = [
    "google-analytics.com",
    "googletagmanager.com",
    "googlesyndication.com",
    "googleadservices.com",
    "doubleclick.net",
    "connect.facebook.net",
    "facebook.com",
    "analytics.twitter.com",
    "static.ads-twitter.com",
    "ads.linkedin.com",
    "snap.licdn.com",
    "hotjar.com",
    "hotjar.io",
    "segment.io",
    "segment.com",
    "mixpanel.com",
    "amplitude.com",
    "fullstory.com",
    "sentry.io",
    "bugsnag.com",
    "newrelic.com",
    "nr-data.net",
    "clarity.ms",
    "bat.bing.com",
    "analytics.tiktok.com",
    "sc-static.net",
    "stats.wp.com",
    "plausible.io"
];

function hostOf(url) {
    try {
        return new URL(url).hostname.toLowerCase();
    } catch {
        return "";
    }
}

function baseDomain(host) {
    const parts = host.split(".").filter(Boolean);
    if (parts.length <= 2) return host;
    return parts.slice(-2).join(".");
}

function isTrackerHost(host) {
    if (!host) return false;
    return TRACKER_HOSTS.some(
        (domain) => host === domain || host.endsWith(`.${domain}`)
    );
}

function isCrossSite(capture) {
    const documentHost = hostOf(capture.documentURL || "");
    const requestHost = hostOf(capture.url || "");

    if (!documentHost || !requestHost) return false;

    return baseDomain(documentHost) !== baseDomain(requestHost);
}

function isAssetMime(mime) {
    return (
        mime.startsWith("text/css") ||
        mime.startsWith("image/") ||
        mime.startsWith("font/") ||
        mime.startsWith("video/") ||
        mime.startsWith("audio/") ||
        mime.includes("javascript") ||
        mime.includes("svg")
    );
}

function looksLikeApi(url) {
    return /(\/api\b|\/api\/|\/graphql\b|\/v\d+\b|\.json(\?|$))/i.test(url);
}

export function classify(capture) {
    if (!capture) return { ...CATEGORIES.assets, reason: "Inconnu" };

    if (capture.failed) {
        return {
            ...CATEGORIES.failed,
            reason: capture.failed.errorText || "Erreur réseau"
        };
    }

    const url = capture.url || "";
    const requestHost = hostOf(url);
    const type = capture.type || "";
    const mime = (capture.response?.mimeType || "").toLowerCase();

    if (isTrackerHost(requestHost)) {
        return {
            ...CATEGORIES.thirdParty,
            reason: "Domaine analytics/pub/tracker"
        };
    }

    if (DOCUMENT_TYPES.has(type) || mime.includes("html")) {
        return { ...CATEGORIES.documents, reason: "Document/navigation HTML" };
    }

    if (ASSET_TYPES.has(type) || isAssetMime(mime)) {
        return { ...CATEGORIES.assets, reason: "Asset statique" };
    }

    const crossSite = isCrossSite(capture);

    if (API_TYPES.has(type) || mime.includes("json") || looksLikeApi(url)) {
        if (crossSite) {
            return {
                ...CATEGORIES.thirdParty,
                reason: "XHR/Fetch cross-site"
            };
        }

        return {
            ...CATEGORIES.api,
            reason: mime.includes("json") ? "Réponse JSON" : "XHR/Fetch"
        };
    }

    if (crossSite) {
        return { ...CATEGORIES.thirdParty, reason: "Requête cross-site" };
    }

    return { ...CATEGORIES.api, reason: "Requête applicative" };
}
