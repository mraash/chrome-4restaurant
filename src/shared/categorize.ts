import type { Category } from './types';

const COMBINING_MARKS = /\p{M}/gu;

/**
 * Normalizes a product name or keyword for comparison: trims surrounding whitespace,
 * lowercases and strips diacritics (e.g. "Žāvētas plūmes" → "zavetas plumes").
 */
export function normalizeProductName(text: string): string {
    return text
        .trim()
        .normalize('NFD')
        .replace(COMBINING_MARKS, '')
        .toLowerCase();
}

/**
 * Returns the first category that has a keyword equal to the product name, or `null`
 * for the catch-all bucket. Comparison ignores only letter case and diacritics.
 */
export function categorize(productName: string, categories: Category[]): Category | null {
    const name = normalizeProductName(productName);
    if (name === '') return null;
    for (const cat of categories) {
        for (const rule of cat.rules) {
            if (normalizeProductName(rule.keyword) === name) return cat;
        }
    }
    return null;
}
