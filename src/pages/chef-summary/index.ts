import { CATCHALL_CATEGORY_NAME } from '../../shared/constants';
import { getConfig } from '../../shared/storage';
import type { Category } from '../../shared/types';
import DIENAS_STYLES from './styles.inject.css';

const LV_COLLATOR = new Intl.Collator('lv-LV', { sensitivity: 'base' });

const MEAL_TAGS: Record<string, string> = {
    'Brokastis': 'B',
    'Pusdienas': 'P',
    'Vakariņas': 'V',
    'Otrās vakariņas': 'OV',
};

const MEAL_ORDER = ['B', 'P', 'V', 'OV'];

interface MealEntry {
    recipe: string;
    portions: number;
    quantity: number;
}

interface IngredientData {
    unit: string;
    total: number;
    byMeal: Map<string, MealEntry[]>;
}

function getMealTag(h1Text: string): string {
    const match = h1Text.match(/\d+\.\s+(.+)/);
    const name = match ? match[1]!.trim() : h1Text.trim();
    return MEAL_TAGS[name] ?? name;
}

function parseQty(text: string): { value: number; unit: string } | null {
    const m = text.trim().match(/^([\d.]+)\s+(.+)$/);
    if (!m) return null;
    return { value: parseFloat(m[1]!), unit: m[2]! };
}

// Decimal places per unit — extract to options page config when needed.
const UNIT_DECIMALS: Record<string, number> = {
    kg: 3, l: 3,
    g: 0,  ml: 0,
    gab: 1, 'gab.': 1,
};
const DEFAULT_DECIMALS = 3;

function fmt(n: number, unit: string): string {
    const decimals = UNIT_DECIMALS[unit.trim().toLowerCase()] ?? DEFAULT_DECIMALS;
    return n.toFixed(decimals);
}

function findChefTable(): HTMLTableElement | null {
    for (const t of document.querySelectorAll<HTMLTableElement>('table')) {
        if (t.querySelector('tr.recipe-row')) return t;
    }
    return null;
}

function extractMetadata(): { date: string; menus: string[] } {
    let date = '';
    const menus: string[] = [];

    for (const h2 of document.querySelectorAll('h2')) {
        if (h2.textContent?.trim() !== 'Ēdienkarte') continue;
        let node: Node | null = h2.nextSibling;
        let idx = 0;
        while (node) {
            if (node.nodeType === Node.TEXT_NODE) {
                const text = (node.textContent ?? '').trim();
                if (text) {
                    if (idx === 0) date = text.replace(/^Datums:\s*/, '');
                    else if (idx === 2) { menus.push(text); break; }
                    idx++;
                }
            }
            node = node.nextSibling;
        }
    }

    return { date, menus };
}

function parseIngredients(): Map<string, IngredientData> {
    const table = findChefTable();
    if (!table) throw new Error('Pavāra kopsavilkuma tabula nav atrasta');

    const map = new Map<string, IngredientData>();
    let currentMeal = 'B';
    let currentRecipe = '';
    let currentPortions = 0;

    for (const row of table.querySelectorAll<HTMLTableRowElement>('tbody tr')) {
        const h1 = row.querySelector('h1');
        if (h1) {
            currentMeal = getMealTag(h1.textContent ?? '');
            continue;
        }

        if (row.classList.contains('categ-total-row')) continue;

        const cells = Array.from(row.cells);

        if (row.classList.contains('recipe-row')) {
            currentRecipe = (cells[0]?.textContent ?? '').replace(/ /g, '').trim();
            currentPortions = parseInt((cells[1]?.textContent ?? '0').trim(), 10);
            continue;
        }

        if (cells[0]?.getAttribute('colspan') === '2' && cells.length >= 2) {
            const ingredient = (cells[0].textContent ?? '').trim();
            const parsed = parseQty((cells[1]?.textContent ?? '').trim());
            if (!ingredient || !parsed) continue;

            let data = map.get(ingredient);
            if (!data) {
                data = { unit: parsed.unit, total: 0, byMeal: new Map() };
                map.set(ingredient, data);
            }
            data.total += parsed.value;

            if (!data.byMeal.has(currentMeal)) data.byMeal.set(currentMeal, []);
            data.byMeal.get(currentMeal)!.push({
                recipe: currentRecipe,
                portions: currentPortions,
                quantity: parsed.value,
            });
        }
    }

    return map;
}

function categorize(name: string, categories: Category[]): Category | null {
    const lower = name.toLowerCase();
    for (const cat of categories) {
        for (const rule of cat.rules) {
            const kw = rule.keyword.trim();
            if (kw && lower.includes(kw.toLowerCase())) return cat;
        }
    }
    return null;
}

function ingredientRow(name: string, data: IngredientData): string {
    const breakdown = MEAL_ORDER
        .filter(tag => data.byMeal.has(tag))
        .map(tag => {
            const entries = data.byMeal.get(tag)!;
            const parts = entries
                .map(e => `${e.recipe} (${e.portions}) – ${fmt(e.quantity, data.unit)}`)
                .join('; ');
            return `<span class="breakdown-line"><span class="tag">${tag}</span>${parts}</span>`;
        })
        .join('');
    return `<tr><td>${name}</td><td class="center nowrap">${data.unit}</td><td class="right">${fmt(data.total, data.unit)}</td><td class="small">${breakdown}</td></tr>`;
}

function categoryHeaderRow(title: string): string {
    return `<tr class="cat-header"><td colspan="4">${title}</td></tr>`;
}

function renderRows(ingredients: Map<string, IngredientData>, categories: Category[]): string {
    const byCategory = new Map<string, Array<[string, IngredientData]>>();
    for (const cat of categories) byCategory.set(cat.id, []);
    const catchall: Array<[string, IngredientData]> = [];

    for (const entry of ingredients.entries()) {
        const cat = categorize(entry[0], categories);
        if (cat) byCategory.get(cat.id)!.push(entry);
        else catchall.push(entry);
    }

    const sortEntries = (a: [string, IngredientData], b: [string, IngredientData]) =>
        LV_COLLATOR.compare(a[0], b[0]);

    const rows: string[] = [];
    for (const cat of categories) {
        const entries = byCategory.get(cat.id);
        if (!entries || entries.length === 0) continue;
        entries.sort(sortEntries);
        rows.push(categoryHeaderRow(cat.name || 'Bez nosaukuma'));
        for (const [name, data] of entries) rows.push(ingredientRow(name, data));
    }
    if (catchall.length > 0) {
        catchall.sort(sortEntries);
        rows.push(categoryHeaderRow(CATCHALL_CATEGORY_NAME));
        for (const [name, data] of catchall) rows.push(ingredientRow(name, data));
    }

    return rows.join('\n');
}

export async function convertChefSummary(): Promise<void> {
    const { date, menus } = extractMetadata();
    const ingredients = parseIngredients();
    const { categories } = await getConfig();

    document.querySelectorAll('link[rel="stylesheet"], style').forEach(el => el.remove());
    const style = document.createElement('style');
    style.textContent = DIENAS_STYLES;
    document.head.appendChild(style);
    document.title = 'Dienas izejvielu kopsavilkums';

    document.body.innerHTML = `
<div class="page">
  <h1>Dienas izejvielu kopsavilkums</h1>
  <div class="meta">Datums: ${date}<br>Ēdienkartes: ${menus.join('; ')}</div>
  <table>
    <thead>
      <tr>
        <th style="width:22%">Izejviela</th>
        <th style="width:5%">Mērv.</th>
        <th style="width:8%">Kopā</th>
        <th style="width:65%">Receptēm</th>
      </tr>
    </thead>
    <tbody>
      ${renderRows(ingredients, categories)}
    </tbody>
  </table>
  <div class="legend">B – brokastis; P – pusdienas; V – vakariņas; OV – otrās vakariņas.<br>Skaitlis iekavās pēc receptes nosaukuma ir porciju skaits.</div>
</div>`;
}
