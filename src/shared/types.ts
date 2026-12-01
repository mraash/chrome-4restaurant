export interface CategoryRule {
    /** Full product name, matched exactly against the product name (ignoring case and diacritics). */
    keyword: string;
}

export interface Category {
    id: string;
    name: string;
    rules: CategoryRule[];
}

export interface DynamicColumns {
    /** Header text of the "total quantity" column. */
    totalColumn: string;
    /** Header texts of meal columns whose values become proportional formulas in the Excel export. */
    mealColumns: string[];
}

export interface FileNames {
    /** Base name (without extension) for the Excel export. */
    excel: string;
    /** Base name (without extension) for the Horizon export. */
    horizon: string;
}

export interface ExtensionConfig {
    categories: Category[];
    dynamicColumns: DynamicColumns;
    fileNames: FileNames;
}

export type ContextMenuAction
    = | 'group-products'
        | 'export-excel'
        | 'export-horizon-with-quantity'
        | 'export-horizon-codes-only'
        | 'convert-chef-summary';

export type RuntimeAction = ContextMenuAction | 'read-product-request';

export interface RuntimeMessage {
    action: RuntimeAction;
}

export interface RuntimeResponse {
    ok: boolean;
    error?: string;
    /** Set only for `read-product-request`; `null` when the page is not a product request. */
    request?: ProductRequest | null;
}

export interface HeaderSegment {
    kind: 'heading' | 'block' | 'text' | 'date';
    text: string;
}

export interface ProductRow {
    code: string;
    name: string;
    unit: string;
    note: string;
    total: number;
}

/** A product request read from a single page. */
export interface ProductRequest {
    /** Request date as `YYYY-MM-DD`. */
    date: string;
    /** Document heading. */
    title: string;
    header: HeaderSegment[];
    rows: ProductRow[];
    footer: string[];
    /** Whether the signature labels in the footer have already been swapped. */
    signaturesReplaced: boolean;
    /** Absolute URLs of the stylesheets linked from the page. */
    stylesheets: string[];
}
