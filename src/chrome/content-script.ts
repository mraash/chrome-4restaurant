import { groupProducts } from '../content/group-products';
import { readProductRequest } from '../content/read-request';
import { replaceSignatures } from '../content/signature-replace';
import { convertChefSummary } from '../pages/chef-summary';
import { exportExcel } from '../exporters/excel';
import { exportHorizon } from '../exporters/horizon';
import type { RuntimeMessage, RuntimeResponse } from '../shared/types';

// Guard against double-registration when the service worker injects this script on demand
// (after extension reload) and the manifest also injects it on a subsequent page reload.
type ContentGlobal = { __fourRestaurantContentLoaded?: boolean };
const g = globalThis as unknown as ContentGlobal;
if (!g.__fourRestaurantContentLoaded) {
    g.__fourRestaurantContentLoaded = true;

    chrome.runtime.onMessage.addListener(
        (message: RuntimeMessage, _sender, sendResponse: (response: RuntimeResponse) => void) => {
            handle(message)
                .then(response => sendResponse(response))
                .catch((err: unknown) => {
                    console.error('[4Restaurant]', err);
                    sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) });
                });
            return true;
        },
    );
}

async function handle(message: RuntimeMessage): Promise<RuntimeResponse> {
    switch (message.action) {
        case 'group-products':
            await groupProducts();
            replaceSignatures();
            break;
        case 'export-excel':
            await exportExcel();
            break;
        case 'export-horizon-with-quantity':
            await exportHorizon({ includeQuantities: true });
            break;
        case 'export-horizon-codes-only':
            await exportHorizon({ includeQuantities: false });
            break;
        case 'convert-chef-summary':
            await convertChefSummary();
            break;
        case 'read-product-request':
            return { ok: true, request: await readProductRequest() };
    }
    return { ok: true };
}
