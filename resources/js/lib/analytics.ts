/**
 * Lightweight analytics: GA4-compatible dataLayer events plus a beacon to the
 * server so server-side reporting can join the same stream. No personal data
 * beyond what the booking form already collects is ever sent.
 */

declare global {
    interface Window {
        dataLayer?: unknown[];
    }
}

const AI_REFERRERS = [
    'chatgpt.com',
    'chat.openai.com',
    'perplexity.ai',
    'gemini.google.com',
    'claude.ai',
    'copilot.microsoft.com',
];

export function detectAiReferral(): string | null {
    if (typeof document === 'undefined') {
        return null;
    }

    const referrer = document.referrer;

    try {
        const host = new URL(referrer).hostname;

        return AI_REFERRERS.find((ai) => host.endsWith(ai)) ?? null;
    } catch {
        return null;
    }
}

let initialized = false;

export function initAnalytics(): void {
    if (initialized || typeof window === 'undefined') {
        return;
    }

    initialized = true;
    window.dataLayer ??= [];

    const ai = detectAiReferral();

    if (ai) {
        event('ai_referral', { source: ai });
    }

    event('page_view', { path: window.location.pathname });
}

export function event(name: string, payload: Record<string, unknown> = {}): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.dataLayer ??= [];
    window.dataLayer.push({ event: name, ...payload });

    void fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, payload }),
        keepalive: true,
    }).catch(() => {
        // Analytics must never break the page.
    });
}

export function track(name: string, payload: Record<string, unknown> = {}): void {
    event(name, payload);
}
