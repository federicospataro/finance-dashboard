import { Transaction } from '../models/transaction.model';

/**
 * Detection of MONTHLY recurring EXPENSES (subscriptions, bills, rent…).
 *
 * The bank export has no "recurrence" flag, so it is inferred from history:
 * outgoing transactions are grouped by merchant, then the intervals between
 * consecutive occurrences are checked: a series is kept when the average
 * rhythm is ~30 days (25–36) and it repeats at least 3 times, regularly.
 *
 * Only expenses are considered (income like the salary is ignored) and the
 * amount is NOT part of the grouping key: a bill recurs even if its amount
 * changes a little, so the amount is reported as an average with its range.
 */

const MS_PER_DAY = 86_400_000;

/** Accepted median interval for a monthly recurrence */
const MIN_INTERVAL_DAYS = 25;
const MAX_INTERVAL_DAYS = 36;

/** Fewer occurrences than this are not enough to call it a recurrence */
const MIN_OCCURRENCES = 3;

/** Share of intervals close to the median needed to be believable */
const MIN_REGULARITY = 0.75;
/** Regularity needed to consider the series consolidated */
const RELIABLE_REGULARITY = 0.85;

/** Descriptions that carry no merchant name (the merchant is in the details) */
const GENERIC_DESCRIPTIONS = new Set([
  'pagamento',
  'pagamento pos',
  'pagamento su pos',
  'pagamento pos kart',
  'pagamento tramite pos',
  'pagamento tramite pos kart',
  'pagamento online',
]);

export interface RecurringItem {
  /** Grouping key (normalized merchant) */
  key: string;
  /** Human label (as written in the statement) */
  label: string;
  description: string;
  category: string;
  /** Median interval between occurrences, in days (~30 for monthly) */
  intervalDays: number;
  /** Average amount (negative = expense) */
  amount: number;
  amountMin: number;
  amountMax: number;
  /** true when the amount never changed */
  amountStable: boolean;
  occurrences: number;
  firstDate: Date;
  lastDate: Date;
  /** Estimated date of the next occurrence */
  nextDate: Date;
  /** false = the series stopped (no occurrence for more than 1.6 months) */
  active: boolean;
  /**
   * true = enough occurrences and a very regular rhythm: the series can be
   * trusted and it is summed into the fixed monthly total.
   */
  reliable: boolean;
  /** 0..1 – how regular the intervals are */
  confidence: number;
}

export interface RecurringSummary {
  items: RecurringItem[];
  /** Running monthly series (all of them) */
  activeCount: number;
  /** Running series with too little evidence to be summed */
  uncertainCount: number;
  /** Absolute fixed monthly / yearly expenses (reliable & running only) */
  monthlyExpenses: number;
  yearlyExpenses: number;
}

// ── Text helpers ────────────────────────────────────────────────────────────

function normalizeText(value: string): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Remove codes, dates and references that change at every occurrence */
function stripCodes(text: string): string {
  return text
    .replace(/\b[a-z]*\d{4,}\w*\b/gi, ' ')                       // 0126032618994438, FM648378771
    .replace(/\b\d{1,2}[\/\-.]\d{1,2}([\/\-.]\d{2,4})?\b/g, ' ') // dates
    .replace(/\b(cod|disp|mandato|nome|abi|carta|n)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s'&*.\-]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract the merchant name from the "Dettagli" text of generic operations */
function merchantFromDetails(details: string): string {
  let text = (details ?? '').trim();
  if (!text) return '';

  // "Pagamento su POS <marchio> …"
  text = text.replace(/^.*?\bpos\b\s*/i, '');

  // "EFFETTUATO IL … PRESSO <marchio>"
  const presso = /\bpresso\s+(.+)$/i.exec(text);
  if (presso) text = presso[1];

  // Cut everything after "Carta n. …" or after a date
  text = text.split(/\bcarta\b/i)[0];
  text = text.replace(/\b\d{1,2}[\/\-.]\d{1,2}([\/\-.]\d{2,4})?.*$/, '');

  return text.replace(/[.\-–]+$/, '').trim();
}

/**
 * Merchant label + grouping key of a transaction.
 * Returns both the text to display and its normalized form.
 */
export function merchantIdentity(t: Transaction): { key: string; label: string } {
  const descNorm = normalizeText(t.description);
  let label = (t.description ?? '').trim();

  if (GENERIC_DESCRIPTIONS.has(descNorm) || descNorm === '') {
    const fromDetails = merchantFromDetails(t.details);
    if (fromDetails) label = fromDetails;
  }

  const key = stripCodes(normalizeText(label)) || descNorm || 'sconosciuto';
  return { key, label };
}

// ── Math helpers ────────────────────────────────────────────────────────────

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ── Detection ───────────────────────────────────────────────────────────────

/**
 * Find MONTHLY recurring expenses among the given transactions.
 * Only outgoing transactions (amount < 0) are considered.
 * Items are sorted by monthly amount (biggest fixed costs first), with the
 * consolidated + running series before the ones to double check.
 */
export function detectRecurring(transactions: Transaction[]): RecurringItem[] {
  // Recurring income (salary…) is out of scope: expenses only
  const expenses = transactions.filter((t) => t.amount < 0);
  if (expenses.length === 0) return [];

  // Reference "today" = last transaction day, to tell running series from
  // series that stopped.
  let dataEnd = expenses[0].date;
  for (const t of expenses) {
    if (t.date > dataEnd) dataEnd = t.date;
  }

  // Group by merchant
  const groups = new Map<string, Transaction[]>();
  for (const t of expenses) {
    const { key } = merchantIdentity(t);
    const list = groups.get(key);
    if (list) list.push(t);
    else groups.set(key, [t]);
  }

  const items: RecurringItem[] = [];

  for (const [key, list] of groups) {
    if (list.length < MIN_OCCURRENCES) continue;

    const sorted = [...list].sort((a, b) => a.date.getTime() - b.date.getTime());

    // Same-day duplicates would break the interval logic: collapse them
    const unique: Transaction[] = [];
    for (const t of sorted) {
      const prev = unique[unique.length - 1];
      if (prev && daysBetween(prev.date, t.date) === 0) continue;
      unique.push(t);
    }
    if (unique.length < MIN_OCCURRENCES) continue;

    const intervals: number[] = [];
    for (let i = 1; i < unique.length; i++) {
      intervals.push(daysBetween(unique[i - 1].date, unique[i].date));
    }

    // Only monthly rhythms (~30 days) are accepted
    const intervalDays = median(intervals);
    if (intervalDays < MIN_INTERVAL_DAYS || intervalDays > MAX_INTERVAL_DAYS) continue;

    // Regularity: share of intervals close to the median
    const tolerance = Math.max(3, intervalDays * 0.3);
    const regular = intervals.filter((d) => Math.abs(d - intervalDays) <= tolerance).length;
    const regularity = regular / intervals.length;
    if (regularity < MIN_REGULARITY) continue;

    const amounts = unique.map((t) => t.amount);
    const amountMin = Math.min(...amounts);
    const amountMax = Math.max(...amounts);
    const amount = amounts.reduce((s, a) => s + a, 0) / amounts.length;

    const lastDate = unique[unique.length - 1].date;
    const nextDate = new Date(lastDate.getTime() + intervalDays * MS_PER_DAY);

    const last = unique[unique.length - 1];
    const { label } = merchantIdentity(last);

    const reliable = unique.length >= 3 && regularity >= RELIABLE_REGULARITY;
    const active = daysBetween(lastDate, dataEnd) <= intervalDays * 1.6;

    items.push({
      key,
      label,
      description: last.description,
      category: last.category,
      intervalDays,
      amount,
      amountMin,
      amountMax,
      amountStable: Math.abs(amountMax - amountMin) < 0.005,
      occurrences: unique.length,
      firstDate: unique[0].date,
      lastDate,
      nextDate,
      active,
      reliable,
      confidence: regularity,
    });
  }

  return items.sort((a, b) => {
    // consolidated + running series first, then the ones to double check
    const rankA = (a.active ? 0 : 2) + (a.reliable ? 0 : 1);
    const rankB = (b.active ? 0 : 2) + (b.reliable ? 0 : 1);
    if (rankA !== rankB) return rankA - rankB;
    return Math.abs(b.amount) - Math.abs(a.amount);
  });
}

/** Aggregate the detected items into the fixed monthly / yearly amounts */
export function summarizeRecurring(items: RecurringItem[]): RecurringSummary {
  let monthlyExpenses = 0;
  let activeCount = 0;
  let uncertainCount = 0;

  for (const item of items) {
    if (!item.active) continue;
    activeCount++;

    // Uncertain series (too few occurrences or irregular rhythm) are listed
    // but never summed into the fixed total.
    if (!item.reliable) {
      uncertainCount++;
      continue;
    }

    monthlyExpenses += Math.abs(item.amount);
  }

  return {
    items,
    activeCount,
    uncertainCount,
    monthlyExpenses,
    yearlyExpenses: monthlyExpenses * 12,
  };
}
