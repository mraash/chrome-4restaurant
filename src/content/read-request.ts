import { MERGED_MARKER, SEPARATOR_ROW_CLASS, SIGNATURE_DONE_MARKER } from '../shared/constants';
import { parseDateLine } from '../shared/dates';
import { getConfig } from '../shared/storage';
import type { HeaderSegment, ProductRequest, ProductRow } from '../shared/types';
import { findProductTable, readLayout, type TableLayout } from './table';

const QUANTITY = /^\d+(?:[.,]\d+)?$/;

/**
 * Reads the product request shown on the current page without modifying it.
 * Returns `null` if the page is not a product request or is itself a merged one.
 * Throws if it is a product request but cannot be read reliably.
 */
export async function readProductRequest(): Promise<ProductRequest | null> {
    if (document.body.dataset[MERGED_MARKER] === '1') return null;
    const table = findProductTable();
    if (!table) return null;
    const layout = readLayout(table);
    if (!layout) return null;

    const header = readHeader(table);
    const dateLine = header.find(segment => segment.kind === 'date');
    const date = dateLine ? parseDateLine(dateLine.text) : null;
    if (date === null) throw new Error('Pieprasījuma datums nav atpazīts');

    const config = await getConfig();
    return {
        date,
        title: header.find(segment => segment.kind === 'heading')?.text ?? '',
        header,
        rows: readRows(layout, config.dynamicColumns.totalColumn),
        footer: readFooter(table),
        signaturesReplaced: document.body.dataset[SIGNATURE_DONE_MARKER] === '1',
        stylesheets: Array.from(
            document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet" i][href]'),
            link => link.href,
        ),
    };
}

function readRows(layout: TableLayout, totalColumn: string): ProductRow[] {
    const codeIdx = requireColumn(layout, 'Kods');
    const nameIdx = requireColumn(layout, 'Nosaukums');
    const unitIdx = requireColumn(layout, 'Mērvienība');
    const totalIdx = requireColumn(layout, totalColumn);
    const noteIdx = layout.headerIndex.get('Piezīmes');

    const rows: ProductRow[] = [];
    for (const tr of layout.bodyRows) {
        if (tr.classList.contains(SEPARATOR_ROW_CLASS) || tr.cells.length === 0) continue;
        const name = cellText(tr, nameIdx);
        if (tr.cells.length !== layout.headers.length) {
            throw new Error(`Rindai "${name}" ir neparasts kolonnu skaits`);
        }
        const totalText = cellText(tr, totalIdx).replace(/\s+/g, '');
        if (!QUANTITY.test(totalText)) {
            throw new Error(`Produktam "${name}" kolonnā "${totalColumn}" nav skaitļa`);
        }
        rows.push({
            code: cellText(tr, codeIdx),
            name,
            unit: cellText(tr, unitIdx),
            note: noteIdx === undefined ? '' : cellText(tr, noteIdx),
            total: Number(totalText.replace(',', '.')),
        });
    }
    return rows;
}

function requireColumn(layout: TableLayout, header: string): number {
    const idx = layout.headerIndex.get(header);
    if (idx === undefined) throw new Error(`Kolonna "${header}" nav atrasta`);
    return idx;
}

function cellText(tr: HTMLTableRowElement, idx: number): string {
    return normalize(tr.cells[idx]?.textContent);
}

/** Collects the header segments — every element and text node above the product table. */
function readHeader(table: HTMLTableElement): HeaderSegment[] {
    const segments: HeaderSegment[] = [];
    for (const node of document.body.childNodes) {
        if (node === table) break;
        if (node instanceof HTMLTableElement) continue;
        if (!(node instanceof Element) && !(node instanceof Text)) continue;
        const text = normalize(node.textContent);
        if (text) segments.push({ kind: segmentKind(node, text), text });
    }
    return segments;
}

function segmentKind(node: Element | Text, text: string): HeaderSegment['kind'] {
    if (text.startsWith('Datums:')) return 'date';
    if (node instanceof HTMLHeadingElement) return 'heading';
    return node instanceof Element ? 'block' : 'text';
}

/** Collects the footer lines below the product table; an empty string stands for a blank line. */
function readFooter(table: HTMLTableElement): string[] {
    const lines: string[] = [];
    let current = '';
    const flush = (): void => {
        lines.push(normalize(current));
        current = '';
    };
    for (let node = table.nextSibling; node !== null; node = node.nextSibling) {
        if (node instanceof Text) {
            current += node.data;
        } else if (node instanceof HTMLBRElement) {
            flush();
        } else if (node instanceof Element && !node.matches('script, style')) {
            current += node.textContent ?? '';
            flush();
        }
    }
    flush();

    while (lines[0] === '') lines.shift();
    while (lines[lines.length - 1] === '') lines.pop();
    return lines;
}

function normalize(text: string | null | undefined): string {
    return (text ?? '').replace(/\s+/g, ' ').trim();
}
