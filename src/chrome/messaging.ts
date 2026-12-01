import type { RuntimeMessage, RuntimeResponse } from '../shared/types';

/**
 * Sends a message to the content script of a tab. If the content script is not loaded yet
 * (the page was open before the extension was loaded), injects it and retries.
 */
export async function sendToTab(tabId: number, message: RuntimeMessage): Promise<RuntimeResponse> {
    try {
        return await chrome.tabs.sendMessage<RuntimeMessage, RuntimeResponse>(tabId, message);
    } catch {
        const files = (chrome.runtime.getManifest().content_scripts ?? [])
            .flatMap(cs => cs.js ?? [])
            .filter((f): f is string => typeof f === 'string');
        await chrome.scripting.executeScript({ target: { tabId }, files });
        return await chrome.tabs.sendMessage<RuntimeMessage, RuntimeResponse>(tabId, message);
    }
}
