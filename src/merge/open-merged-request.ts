import { MERGED_PAGE } from '../shared/constants';
import { getConfig } from '../shared/storage';
import type { ProductRequest } from '../shared/types';
import { buildMergedDocument } from './build-document';
import { mergeRequests } from './merge-requests';
import { saveMergedDocument } from './merged-storage';

/** Merges the requests and opens the result in a new tab. */
export async function openMergedRequest(requests: readonly ProductRequest[]): Promise<void> {
    const merged = mergeRequests(requests);
    const warnings = [...merged.warnings];
    const styles: string[] = [];
    for (const url of merged.stylesheets) {
        const css = await loadStylesheet(url);
        if (css === null) warnings.push(`Stilu fails nav nolasāms: ${url}`);
        else styles.push(css);
    }

    const html = buildMergedDocument(merged, await getConfig(), styles);
    const id = await saveMergedDocument(html, warnings);
    // Activating the new tab closes the popup, so this must be the last step.
    await chrome.tabs.create({ url: `${chrome.runtime.getURL(MERGED_PAGE)}?id=${id}` });
}

async function loadStylesheet(url: string): Promise<string | null> {
    try {
        const response = await fetch(url);
        return await response.text();
    } catch {
        return null;
    }
}
