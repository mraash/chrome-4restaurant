const KEY_PREFIX = 'merged-request-';

/** Older documents are dropped: session storage has a limited quota. */
const MAX_DOCUMENTS = 20;

export interface MergedDocument {
    html: string;
    warnings: string[];
    /** Creation time in milliseconds since the epoch. */
    createdAt: number;
}

/** Stores a merged document until the browser is closed. Returns its identifier. */
export async function saveMergedDocument(html: string, warnings: string[]): Promise<string> {
    await dropOldDocuments();
    const id = crypto.randomUUID();
    const merged: MergedDocument = { html, warnings, createdAt: Date.now() };
    await chrome.storage.session.set({ [KEY_PREFIX + id]: merged });
    return id;
}

export async function loadMergedDocument(id: string): Promise<MergedDocument | null> {
    const key = KEY_PREFIX + id;
    const result = await chrome.storage.session.get(key);
    return (result[key] as MergedDocument | undefined) ?? null;
}

async function dropOldDocuments(): Promise<void> {
    const items = await chrome.storage.session.get(null);
    const newestFirst = Object.entries(items)
        .filter(([key]) => key.startsWith(KEY_PREFIX))
        .map(([key, value]) => ({ key, createdAt: (value as MergedDocument).createdAt }))
        .sort((a, b) => b.createdAt - a.createdAt);
    const expired = newestFirst.slice(MAX_DOCUMENTS - 1).map(item => item.key);
    if (expired.length > 0) await chrome.storage.session.remove(expired);
}
