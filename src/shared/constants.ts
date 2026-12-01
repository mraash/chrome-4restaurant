import { DEFAULT_CATEGORIES } from '../data/default-categories';
import type { ContextMenuAction, ExtensionConfig } from './types';

export const STORAGE_KEY = 'config';

export const DEFAULT_CONFIG: ExtensionConfig = {
    categories: DEFAULT_CATEGORIES,
    dynamicColumns: {
        totalColumn: 'Kopā',
        mealColumns: ['1. Brokastis', '2. Pusdienas', '3. Vakariņas', '4. Otrās vakariņas'],
    },
    fileNames: {
        excel: 'Pieprasījums',
        horizon: '_nor',
    },
};

/**
 * Signature label swaps applied after grouping AND in the Excel export footer.
 * Each entry fires at most once per run; idempotency is enforced via a body marker.
 */
export const SIGNATURE_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
    ['Virtuves vadītāja', 'Pārtikas noliktavas prečzinis'],
    ['Valdes priekšsēdētājs', 'Virtuves vadītāja'],
];

export const SIGNATURE_DONE_MARKER = 'fourRestaurantSig';
export const SEPARATOR_ROW_CLASS = 'four-restaurant-separator';
/** Default name for the bucket holding products that don't match any category. */
export const CATCHALL_CATEGORY_NAME = 'Pārējie';

/** Body dataset key that marks a document produced by merging several product requests. */
export const MERGED_MARKER = 'fourRestaurantMerged';
export const REQUESTED_CELL_CLASS = 'four-restaurant-requested';
export const ISSUED_CELL_CLASS = 'four-restaurant-issued';
export const ISSUED_COLUMN = 'Izsn.';
/** Extension page that shows a merged product request. */
export const MERGED_PAGE = 'merged.html';

export interface ContextMenuDef {
    id: string;
    title: string;
    action?: ContextMenuAction;
    parentId?: string;
}

export const CONTEXT_MENU_ITEMS: ReadonlyArray<ContextMenuDef> = [
    { id: 'product-request-parent', title: 'Pieprasījums' },
    { id: 'group-products',                title: 'Apstrādāt pieprasījumu',                  action: 'group-products',                  parentId: 'product-request-parent' },
    { id: 'export-excel',                  title: 'Eksportēt uz Excel',                       action: 'export-excel',                    parentId: 'product-request-parent' },
    { id: 'export-horizon-with-quantity',  title: 'Horizon (ar daudzumu)',                    action: 'export-horizon-with-quantity',    parentId: 'product-request-parent' },
    { id: 'export-horizon-codes-only',     title: 'Horizon (tikai kodi)',                     action: 'export-horizon-codes-only',       parentId: 'product-request-parent' },
];
