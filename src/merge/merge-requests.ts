import { formatDateList } from '../shared/dates';
import type { HeaderSegment, ProductRequest, ProductRow } from '../shared/types';

/** Warehouse and menu number at the end of the heading, e.g. " Nr.Ziema - PAM 5". */
const HEADING_NUMBER = /\s*Nr\..*$/u;

/** Decimal places kept when summing, to hide binary floating-point noise. */
const PRECISION = 1e6;

export interface MergedRow {
    code: string;
    name: string;
    unit: string;
    notes: string[];
    /** Requested quantity by date; dates on which the product was not requested are absent. */
    quantities: Map<string, number>;
    total: number;
}

export interface MergedRequest {
    /** Sorted unique dates as `YYYY-MM-DD`. */
    dates: string[];
    header: HeaderSegment[];
    rows: MergedRow[];
    footer: string[];
    signaturesReplaced: boolean;
    stylesheets: string[];
    warnings: string[];
}

/**
 * Merges product requests by summing the total column. Rows are matched by product code and
 * unit: quantities in different units are never added together. Requests that share a date
 * are summed into the same day column.
 */
export function mergeRequests(requests: readonly ProductRequest[]): MergedRequest {
    const sorted = [...requests].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0];
    if (!first) throw new Error('Nav izvēlēts neviens pieprasījums');

    const dates = [...new Set(sorted.map(request => request.date))];
    const rows = mergeRows(sorted);
    return {
        dates,
        header: mergeHeaders(sorted, dates),
        rows: rows.merged,
        footer: first.footer,
        signaturesReplaced: first.signaturesReplaced,
        stylesheets: first.stylesheets,
        warnings: rows.warnings,
    };
}

function mergeRows(requests: readonly ProductRequest[]): { merged: MergedRow[]; warnings: string[] } {
    const byKey = new Map<string, MergedRow>();
    const byCode = new Map<string, MergedRow>();
    const warnings = new Set<string>();

    for (const request of requests) {
        for (const row of request.rows) {
            const key = JSON.stringify([row.code || row.name, row.unit]);
            let merged = byKey.get(key);
            if (!merged) {
                merged = { code: row.code, name: row.name, unit: row.unit, notes: [], quantities: new Map(), total: 0 };
                byKey.set(key, merged);
            }
            addRow(merged, row, request.date);

            if (merged.name !== row.name) {
                warnings.add(`Kodam ${row.code} ir atšķirīgi nosaukumi: "${merged.name}" un "${row.name}"`);
            }
            const sameCode = byCode.get(row.code);
            if (row.code && sameCode && sameCode.unit !== row.unit) {
                warnings.add(`Kodam ${row.code} ir atšķirīgas mērvienības (${sameCode.unit}, ${row.unit}) — rindas nav summētas`);
            } else if (row.code && !sameCode) {
                byCode.set(row.code, merged);
            }
        }
    }
    return { merged: [...byKey.values()], warnings: [...warnings] };
}

function addRow(target: MergedRow, row: ProductRow, date: string): void {
    target.quantities.set(date, add(target.quantities.get(date) ?? 0, row.total));
    target.total = add(target.total, row.total);
    if (row.note && !target.notes.includes(row.note)) target.notes.push(row.note);
}

function add(a: number, b: number): number {
    return Math.round((a + b) * PRECISION) / PRECISION;
}

/** Keeps every distinct header segment once; the date lines become a single list of dates. */
function mergeHeaders(requests: readonly ProductRequest[], dates: readonly string[]): HeaderSegment[] {
    const merged: HeaderSegment[] = [];
    for (const request of requests) {
        for (const segment of request.header) {
            const text = mergedText(segment, dates);
            if (!merged.some(m => m.kind === segment.kind && m.text === text)) {
                merged.push({ kind: segment.kind, text });
            }
        }
    }
    return merged;
}

function mergedText(segment: HeaderSegment, dates: readonly string[]): string {
    switch (segment.kind) {
        case 'date':
            return `Datums: ${formatDateList(dates)}`;
        case 'heading':
            return segment.text.replace(HEADING_NUMBER, '');
        default:
            return segment.text;
    }
}
