const WEEKDAY_LABELS: readonly string[] = ['Sv', 'Pr', 'Ot', 'Tr', 'Ct', 'Pk', 'Se'];

const MONTHS: readonly string[] = [
    'janvāris', 'februāris', 'marts', 'aprīlis', 'maijs', 'jūnijs',
    'jūlijs', 'augusts', 'septembris', 'oktobris', 'novembris', 'decembris',
];

const MONTHS_LOCATIVE: readonly string[] = [
    'janvārī', 'februārī', 'martā', 'aprīlī', 'maijā', 'jūnijā',
    'jūlijā', 'augustā', 'septembrī', 'oktobrī', 'novembrī', 'decembrī',
];

const DATE_LINE = /^Datums:\s*\p{L}+,\s*(\d{4})\.\s*gada\s+(\d{1,2})\.\s*(\p{L}+)$/u;

interface DateParts {
    year: number;
    /** 1-based month. */
    month: number;
    day: number;
}

/**
 * Parses a request date line, e.g. "Datums: pirmdiena, 2026. gada 19. oktobrī".
 * Returns the date as `YYYY-MM-DD`, or `null` if the line has any other form.
 */
export function parseDateLine(line: string): string | null {
    const match = DATE_LINE.exec(line);
    if (!match) return null;
    const monthIdx = MONTHS_LOCATIVE.indexOf(match[3]!.toLowerCase());
    if (monthIdx === -1) return null;
    return `${match[1]!}-${pad(monthIdx + 1)}-${match[2]!.padStart(2, '0')}`;
}

/** Formats `YYYY-MM-DD` as a column label, e.g. "Pk 23.10". */
export function formatDayLabel(date: string): string {
    const { year, month, day } = split(date);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return `${WEEKDAY_LABELS[weekday]!} ${pad(day)}.${pad(month)}`;
}

/**
 * Lists every date explicitly, without ranges, e.g.
 * "2026. gada 30., 31. decembris, 2027. gada 1., 2. janvāris".
 * The dates must be sorted and unique.
 */
export function formatDateList(dates: readonly string[]): string {
    const parts: string[] = [];
    let previous: DateParts | null = null;
    for (const date of dates) {
        const current = split(date);
        const isNewYear: boolean = previous === null || previous.year !== current.year;
        const isNewMonth: boolean = isNewYear || previous === null || previous.month !== current.month;
        if (isNewMonth && previous !== null) {
            parts[parts.length - 1] += ` ${MONTHS[previous.month - 1]!}`;
        }
        parts.push(isNewYear ? `${current.year}. gada ${current.day}.` : `${current.day}.`);
        previous = current;
    }
    if (previous !== null) parts[parts.length - 1] += ` ${MONTHS[previous.month - 1]!}`;
    return parts.join(', ');
}

function split(date: string): DateParts {
    const [year, month, day] = date.split('-').map(Number);
    return { year: year!, month: month!, day: day! };
}

function pad(n: number): string {
    return String(n).padStart(2, '0');
}
