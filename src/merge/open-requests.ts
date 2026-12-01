import { sendToTab } from '../chrome/messaging';
import type { ProductRequest, RuntimeResponse } from '../shared/types';

const RESPONSE_TIMEOUT_MS = 5000;
const HTML_URL = /\.html?(?:[?#]|$)/i;

export interface OpenRequest {
    tabId: number;
    tabTitle: string;
    request: ProductRequest | null;
    /** Why the request could not be read; `null` if it was read. */
    error: string | null;
    /** Whether another open tab with the same content precedes this one. */
    isDuplicate: boolean;
}

/** Finds the product requests open in any tab, sorted by date; unreadable ones come last. */
export async function findOpenRequests(): Promise<OpenRequest[]> {
    if (!(await chrome.extension.isAllowedFileSchemeAccess())) {
        throw new Error('Paplašinājuma iestatījumos jāieslēdz "Allow access to file URLs"');
    }
    const tabs = await chrome.tabs.query({ url: 'file:///*' });
    const results = await Promise.all(tabs.map(readTab));
    const found = results.filter(result => result !== null);
    found.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    markDuplicates(found);
    return found;
}

async function readTab(tab: chrome.tabs.Tab): Promise<OpenRequest | null> {
    // Other local files (PDF, images) cannot be read, and they are not product requests either.
    if (tab.id === undefined || !HTML_URL.test(tab.url ?? '')) return null;
    const result = { tabId: tab.id, tabTitle: tab.title ?? '', isDuplicate: false };
    if (tab.discarded) {
        return { ...result, request: null, error: 'Cilnes saturs ir izlādēts no atmiņas' };
    }
    try {
        const response = await withTimeout(sendToTab(tab.id, { action: 'read-product-request' }));
        if (!response.ok) throw new Error(response.error ?? 'Nezināma kļūda');
        if (response.request === undefined) throw new Error('Lapa jāpārlādē');
        return response.request && { ...result, request: response.request, error: null };
    } catch (err: unknown) {
        return { ...result, request: null, error: err instanceof Error ? err.message : String(err) };
    }
}

function withTimeout(response: Promise<RuntimeResponse>): Promise<RuntimeResponse> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Cilne neatbild')), RESPONSE_TIMEOUT_MS);
        response.then(resolve, reject).finally(() => clearTimeout(timer));
    });
}

function sortKey(item: OpenRequest): string {
    return item.request ? `0 ${item.request.date} ${item.request.title}` : `1 ${item.tabTitle}`;
}

function markDuplicates(items: OpenRequest[]): void {
    const seen = new Set<string>();
    for (const item of items) {
        if (!item.request) continue;
        // Row order is ignored: it changes once the request has been grouped.
        const rows = item.request.rows.map(row => JSON.stringify(row)).sort();
        const fingerprint = JSON.stringify([item.request.date, item.request.title, rows]);
        item.isDuplicate = seen.has(fingerprint);
        seen.add(fingerprint);
    }
}
