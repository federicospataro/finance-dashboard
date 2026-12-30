import { Transaction } from '../models/transaction.model';

/**
 * Framework-free mapping layer shared by the CSV and the Excel importers.
 *
 * Both Intesa Sanpaolo exports (the plain CSV and the Excel "Lista Operazioni")
 * contain the same table, only the header row position and the cell types
 * differ. Columns are therefore resolved BY NAME instead of by position.
 *
 * Expected headers (case/space insensitive):
 *   Data · Operazione · Dettagli · Conto o carta · Contabilizzazione ·
 *   Categoria · Valuta · Importo
 */

export type Cell = string | number | boolean | Date | null | undefined;
export type Row = Cell[];

export type CategorizeFn = (description: string, details: string) => string | null;

/** Excel serial day 25569 === 1970-01-01 (1900 date system) */
const EXCEL_EPOCH_OFFSET = 25_569;
const MS_PER_DAY = 86_400_000;

/** Normalize a header/cell text for comparisons */
function norm(value: Cell): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[:*]+$/, '');
}

/** Convert an Excel serial number into a local-midnight Date */
export function excelSerialToDate(serial: number): Date | null {
  if (!isFinite(serial) || serial <= 0) return null;
  // Work in UTC so DST never changes the calendar day, then rebuild locally
  const utc = new Date(Math.round((serial - EXCEL_EPOCH_OFFSET) * MS_PER_DAY));
  if (isNaN(utc.getTime())) return null;
  const local = new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  return isNaN(local.getTime()) ? null : local;
}

function buildDate(year: number, month: number, day: number): Date | null {
  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  if (year < 100) year += year >= 70 ? 1900 : 2000;
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  return d;
}

/**
 * Parse a date cell coming from Excel (Date / serial number) or from a CSV
 * (`d/m/yyyy`, `dd-mm-yyyy`, `yyyy-mm-dd`, …).
 */
export function parseDateCell(value: Cell): Date | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date) {
    if (isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  if (typeof value === 'number') return excelSerialToDate(value);

  const raw = String(value).trim();
  if (!raw) return null;

  // Bare Excel serial stored as text
  if (/^\d{5}(\.\d+)?$/.test(raw)) return excelSerialToDate(parseFloat(raw));

  // d/m/yyyy or d-m-yy (Italian bank format, no leading zeros)
  let m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(raw);
  if (m) return buildDate(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  // yyyy-mm-dd
  m = /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/.exec(raw);
  if (m) return buildDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  // Last resort (ISO timestamps, English month names…)
  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }
  return null;
}

/**
 * Parse an amount coming from Excel (already a number) or from a CSV with
 * Italian formatting: `"-1.234,56"`, `"1.674,00"`, `"-283,99"`, `"€ 12,30"`.
 * Also tolerates English formatting (`1,234.56`).
 */
export function parseAmountCell(value: Cell): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return isFinite(value) ? value : null;

  let s = String(value).trim().replace(/[^\d,.\-+]/g, '');
  if (!s || s === '-' || s === '+') return null;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // The right-most separator is the decimal one
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const decimals = s.split(',')[1] ?? '';
    s = decimals.length > 0 && decimals.length <= 2
      ? s.replace(',', '.')            // "1.234,56" style decimal comma
      : s.replace(/,/g, '');           // "1,234,567" thousands separator
  }

  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

/** True when a row looks like the table header */
export function isHeaderRow(row: Row | undefined): boolean {
  if (!row) return false;
  const cells = row.map(norm);
  const hasDate = cells.includes('data');
  const hasAmount = cells.includes('importo') || cells.includes('amount');
  return hasDate && hasAmount;
}

// ── CSV export (round-trippable) ────────────────────────────────────────────

/**
 * Columns written by "Esporta CSV". They are the same names the importer
 * resolves, plus two extra ones so that a re-import restores the data exactly:
 *   - "Categoria originale" → keeps the bank category even after a manual edit
 *   - "Escluso"             → keeps the temporary exclusion flag
 */
export const EXPORT_COLUMNS = [
  'Data',
  'Operazione',
  'Dettagli',
  'Conto o carta',
  'Categoria',
  'Categoria originale',
  'Valuta',
  'Importo',
  'Escluso',
];

/** 23/06/2026 – the format used by the bank and understood by the importer */
function formatDateCell(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** -1.234,56 – Italian format, read back by parseAmountCell() */
function formatAmountCell(amount: number): string {
  const [intPart, decPart] = Math.abs(amount).toFixed(2).split('.');
  const thousands = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}${thousands},${decPart}`;
}

function csvEscape(value: string, delimiter: string): string {
  const s = value ?? '';
  if (s.includes(delimiter) || s.includes('"') || /[\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Serialize transactions to CSV text that this app can import again
 * (lossless: date, description, details, account, category, original
 * category, currency, amount and excluded flag).
 */
export function toStatementCsv(transactions: Transaction[], delimiter = ';'): string {
  const lines: string[] = [EXPORT_COLUMNS.map((c) => csvEscape(c, delimiter)).join(delimiter)];

  for (const t of transactions) {
    const cells = [
      formatDateCell(t.date),
      t.description,
      t.details,
      t.account,
      t.category,
      t.originalCategory,
      t.currency,
      formatAmountCell(t.amount),
      t.excluded ? 'SI' : 'NO',
    ];
    lines.push(cells.map((c) => csvEscape(c ?? '', delimiter)).join(delimiter));
  }

  return lines.join('\r\n') + '\r\n';
}

/** "SI" / "NO" / "true" / "1" → boolean */
function parseFlag(value: Cell): boolean {
  const s = norm(value);
  return s === 'si' || s === 'sì' || s === 's' || s === '1' || s === 'true' || s === 'yes' || s === 'x';
}

/**
 * Deterministic content hash of a transaction — the canonical identity.
 * Two rows with the same day, amount, operation and details are the *same*
 * transaction: the export always embeds the time and/or a progressive code
 * in the details column, so identical rows are duplicates of the bank export
 * (or of a previous import), never two different operations.
 */
export function transactionHash(
  date: Date,
  description: string,
  details: string,
  amount: number
): string {
  const raw =
    `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` +
    `|${norm(description)}|${norm(details)}|${amount.toFixed(2)}`;

  let h = 5381;
  for (let i = 0; i < raw.length; i++) {
    h = Math.imul(h, 31) ^ raw.charCodeAt(i);
    h |= 0;
  }
  return 'txn_' + (h >>> 0).toString(36);
}

function cellText(value: Cell): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    const d = value;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return String(value).replace(/\s+/g, ' ').trim();
}

export interface MapOptions {
  /** Smart-categorization hook (only used when the bank category is generic) */
  categorize?: CategorizeFn;
  /** Generic category used when the bank category is missing */
  defaultCategory?: string;
}

/**
 * Map raw rows (CSV or Excel) to normalised transactions.
 * Throws a user-friendly error when the table cannot be located.
 */
export function mapStatementRows(rows: Row[], options: MapOptions = {}): Transaction[] {
  const defaultCategory = options.defaultCategory ?? 'Altre uscite';
  const headerIndex = rows.findIndex((row) => isHeaderRow(row));

  if (headerIndex === -1) {
    throw new Error(
      'Formato non riconosciuto: impossibile trovare la riga di intestazione (Data · Operazione · Importo).'
    );
  }

  const header = (rows[headerIndex] ?? []).map(norm);
  const indexOf = (...names: string[]): number => {
    for (const name of names) {
      const i = header.indexOf(name);
      if (i !== -1) return i;
    }
    return -1;
  };

  const iDate     = indexOf('data', 'date');
  const iAmount   = indexOf('importo', 'amount');
  const iOp       = indexOf('operazione', 'operation');
  const iDetails  = indexOf('dettagli', 'details', 'descrizione');
  const iAccount  = header.findIndex((h) => h.startsWith('conto'));
  const iCategory = header.indexOf('categoria') !== -1
    ? header.indexOf('categoria')
    : header.findIndex((h) => h.startsWith('categoria') && !h.startsWith('categoria originale'));
  const iOriginalCategory = header.findIndex((h) => h.startsWith('categoria originale'));
  const iExcluded = indexOf('escluso', 'excluded');
  const iCurrency = indexOf('valuta', 'currency');

  const get = (row: Row, i: number): Cell => (i >= 0 ? row[i] : undefined);

  const seen = new Set<string>();
  const transactions: Transaction[] = [];

  for (let r = headerIndex + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const date = parseDateCell(get(row, iDate));
    if (!date) continue;

    const amount = parseAmountCell(get(row, iAmount));
    if (amount === null) continue;

    const description  = cellText(get(row, iOp));
    const details      = cellText(get(row, iDetails));
    const account      = cellText(get(row, iAccount));
    const currency     = cellText(get(row, iCurrency)) || 'EUR';
    const bankCategory = cellText(get(row, iCategory)) || defaultCategory;

    // Our own export carries the original bank category: keep both values
    const originalCategory =
      iOriginalCategory >= 0 ? cellText(get(row, iOriginalCategory)) || bankCategory : bankCategory;

    // Smart categorization only fills the generic bucket, and never overrides
    // a category that already comes from a previous export.
    const category =
      iOriginalCategory >= 0
        ? bankCategory
        : bankCategory === defaultCategory && options.categorize
          ? options.categorize(description, details) ?? bankCategory
          : bankCategory;

    const excluded = iExcluded >= 0 && parseFlag(get(row, iExcluded));

    const id = transactionHash(date, description, details, amount);

    // The same row repeated inside one export → keep it once
    if (seen.has(id)) continue;
    seen.add(id);

    transactions.push({
      id,
      date,
      description,
      details,
      amount,
      category,
      originalCategory,
      account,
      currency,
      excluded,
      occurrence: 0,
    });
  }

  if (transactions.length === 0) {
    throw new Error('Nessuna transazione trovata nel file.');
  }

  // Stable chronological order (oldest first)
  return transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
}
