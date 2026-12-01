import { groupTable } from '../content/group-products';
import {
    ISSUED_CELL_CLASS,
    ISSUED_COLUMN,
    MERGED_MARKER,
    REQUESTED_CELL_CLASS,
    SIGNATURE_DONE_MARKER,
} from '../shared/constants';
import { formatDateList, formatDayLabel } from '../shared/dates';
import type { ExtensionConfig, HeaderSegment } from '../shared/types';
import type { MergedRequest, MergedRow } from './merge-requests';
import MERGED_STYLES from './merged.inject.css';

/**
 * Builds a self-contained HTML document for a merged request.
 *
 * The markup mirrors the original 4Restaurant report, including the missing doctype (quirks
 * mode) and the single header row, so that the original styles and the exports keep working.
 */
export function buildMergedDocument(
    merged: MergedRequest,
    config: ExtensionConfig,
    styles: readonly string[],
): string {
    const doc = document.implementation.createHTMLDocument(
        `Produktu pieprasījums ${formatDateList(merged.dates)}`,
    );
    doc.head.prepend(
        createMeta(doc, 'Content-Type', 'text/html; charset=UTF-8'),
        createMeta(doc, 'Content-Language', 'lv'),
    );
    for (const css of [...styles, MERGED_STYLES]) {
        const style = doc.createElement('style');
        // Style content is serialized unescaped, so it must not be able to close the element.
        style.textContent = css.replace(/<\/style/gi, '<\\/style');
        doc.head.append(style);
    }

    doc.body.dataset[MERGED_MARKER] = '1';
    if (merged.signaturesReplaced) doc.body.dataset[SIGNATURE_DONE_MARKER] = '1';

    for (const segment of merged.header) appendHeaderSegment(doc, segment);
    doc.body.append(createReportTable(doc));
    const table = createProductTable(doc, merged, config.dynamicColumns.totalColumn);
    doc.body.append(table);
    groupTable(table, config.categories);
    for (const line of merged.footer) doc.body.append(line, doc.createElement('br'));

    return doc.documentElement.outerHTML;
}

function createMeta(doc: Document, name: string, content: string): HTMLMetaElement {
    const meta = doc.createElement('meta');
    meta.httpEquiv = name;
    meta.content = content;
    return meta;
}

function appendHeaderSegment(doc: Document, segment: HeaderSegment): void {
    if (segment.kind === 'heading') {
        const heading = doc.createElement('h2');
        heading.textContent = segment.text;
        doc.body.append(heading);
        return;
    }
    if (segment.kind === 'block') {
        const block = doc.createElement('div');
        block.style.cssFloat = 'left';
        block.textContent = segment.text;
        doc.body.append(block);
    } else {
        doc.body.append(segment.text);
    }
    doc.body.append(doc.createElement('br'));
}

/** Creates a table with a single empty row and the attributes used by 4Restaurant reports. */
function createReportTable(doc: Document): HTMLTableElement {
    const table = doc.createElement('table');
    table.setAttribute('border', '1');
    table.setAttribute('cellspacing', '1');
    table.setAttribute('bordercolor', '#111111');
    table.createTBody().insertRow();
    return table;
}

function createProductTable(doc: Document, merged: MergedRequest, totalColumn: string): HTMLTableElement {
    const table = createReportTable(doc);
    const headerRow = table.rows[0]!;
    for (const header of ['Kods', 'Nosaukums', 'Mērvienība', 'Piezīmes']) {
        appendCell(headerRow, 'th', header);
    }
    for (const date of merged.dates) {
        appendCell(headerRow, 'th', formatDayLabel(date), REQUESTED_CELL_CLASS);
        appendCell(headerRow, 'th', ISSUED_COLUMN, ISSUED_CELL_CLASS);
    }
    appendCell(headerRow, 'th', totalColumn, REQUESTED_CELL_CLASS);

    for (const row of merged.rows) appendProductRow(table.tBodies[0]!, row, merged.dates);
    return table;
}

function appendProductRow(tbody: HTMLTableSectionElement, row: MergedRow, dates: readonly string[]): void {
    const tr = tbody.insertRow();
    for (const text of [row.code, row.name, row.unit, row.notes.join('; ')]) {
        appendCell(tr, 'td', text);
    }
    for (const date of dates) {
        appendCell(tr, 'td', String(row.quantities.get(date) ?? ''), REQUESTED_CELL_CLASS);
        appendCell(tr, 'td', '', ISSUED_CELL_CLASS);
    }
    appendCell(tr, 'td', String(row.total), REQUESTED_CELL_CLASS);
}

function appendCell(tr: HTMLTableRowElement, tag: 'td' | 'th', text: string, className?: string): void {
    const cell = tr.ownerDocument.createElement(tag);
    if (className) cell.className = className;
    cell.textContent = text;
    tr.append(cell);
}
