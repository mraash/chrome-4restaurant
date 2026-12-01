import { loadMergedDocument } from '../merge/merged-storage';
import { showWarnings } from '../merge/warnings';

/**
 * Page that shows a merged product request. Like the original reports, it has no doctype
 * (quirks mode), and it loads the content script so that the exports work here as well.
 */
async function showMergedRequest(): Promise<void> {
    const id = new URLSearchParams(location.search).get('id');
    const stored = id === null ? null : await loadMergedDocument(id);
    if (!stored) {
        document.body.textContent
            = 'Apvienotais pieprasījums vairs nav pieejams. Apvieno pieprasījumus vēlreiz.';
        return;
    }

    const parsed = new DOMParser().parseFromString(stored.html, 'text/html');
    document.head.replaceChildren(...parsed.head.childNodes);
    document.body.replaceWith(parsed.body);
    showWarnings(stored.warnings);
}

void showMergedRequest();
