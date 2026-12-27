'use client';

declare global {
    interface Window {
        dataLayer?: unknown[];
    }
}

const AI_REFERRERS = ['chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'gemini.google.com', 'claude.ai', 'copilot.microsoft.com'];

/** GA4-compatible dataLayer events plus a server beacon (SXO measurement). */
export function track(name: string, properties: Record<string, unknown> = {}): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event: name, ...properties });

    const aiReferrer = detectAiReferrer();

    void fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ name, properties, ai_referrer: aiReferrer }),
    }).catch(() => undefined);
}

const AI_REFERRER_FLAG = 'ai-referrer-tracked';

export function detectAiReferrer(): string | null {
    try {
        const host = new URL(document.referrer || 'https://unknown.invalid').hostname;

        return AI_REFERRERS.find((candidate) => host.endsWith(candidate)) ?? null;
    } catch {
        return null;
    }
}

/** Records the AI-search referral once per session (GEO measurement). */
export function detectAiReferrerOnce(): void {
    if (typeof window === 'undefined' || sessionStorage.getItem(AI_REFERRER_FLAG)) {
        return;
    }

    const source = detectAiReferrer();

    if (source) {
        sessionStorage.setItem(AI_REFERRER_FLAG, source);
        track('ai_referral', { source });
    }
}

