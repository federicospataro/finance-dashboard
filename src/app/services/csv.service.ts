import { Injectable } from '@angular/core';
import Papa from 'papaparse';
import { Transaction } from '../models/transaction.model';
import { CategorizationService } from './categorization.service';

/**
 * Parses Intesa Sanpaolo CSV bank statement exports.
 *
 * Format:
 *  - Rows 1–19: metadata / summary (skipped)
 *  - Row 20   : column headers  → Data | Operazione | Dettagli | Conto o carta | Contabilizzazione | Categoria | Valuta | Importo
 *  - Row 21+  : transaction data
 *
 * Amount encoding: Italian locale – dot for thousands, comma for decimal,
 *   negative amounts wrapped in quotes: "-1.234,56"
 */
@Injectable({ providedIn: 'root' })
export class CsvService {
  constructor(private categorization: CategorizationService) {}

  /**
   * Parse a raw CSV string and return normalised transactions.
   * Throws an error if the file doesn't look like an Intesa Sanpaolo export.
   */
  parse(csvContent: string): Transaction[] {
    // Let PapaParse handle quoting / escaping
    const result = Papa.parse<string[]>(csvContent, {
      skipEmptyLines: true,
    });

    const rows = result.data;

    // Find the header row (first column === 'Data')
    const headerIndex = rows.findIndex((row) => row[0]?.trim() === 'Data');
    if (headerIndex === -1) {
      throw new Error(
        'Formato non riconosciuto: impossibile trovare la riga di intestazione "Data".'
      );
    }

    const transactions: Transaction[] = [];

    for (let i = headerIndex + 1; i < rows.length; i++) {
      const row = rows[i];

      // Skip rows without a date value
      if (!row[0]?.trim()) continue;

      const dateStr   = row[0]?.trim() ?? '';
      const operation = row[1]?.trim() ?? '';
      const details   = row[2]?.trim() ?? '';
      const account   = row[3]?.trim() ?? '';
      const csvCategory = row[5]?.trim() ?? 'Altre uscite';
      const currency  = row[6]?.trim() ?? 'EUR';
      const amountStr = row[7]?.trim() ?? '0';

      const date = this.parseDate(dateStr);
      if (!date) continue;

      const amount = this.parseAmount(amountStr);
      if (isNaN(amount)) continue;

      // Smart categorization: override generic "Altre uscite" with rule engine
      const smartCategory =
        csvCategory === 'Altre uscite'
          ? this.categorization.categorize(operation, details) ?? csvCategory
          : csvCategory;

      transactions.push({
        id: this.stableId(date, operation, details, amount),
        date,
        description: operation,
        details,
        amount,
        category: smartCategory,
        originalCategory: csvCategory,
        account,
        currency,
      });
    }

    if (transactions.length === 0) {
      throw new Error('Nessuna transazione trovata nel file CSV.');
    }

    // Sort chronologically (oldest first)
    return transactions.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  /**
   * Parse "D/M/YYYY" → Date.
   * Intesa Sanpaolo uses no leading zeros.
   */
  private parseDate(raw: string): Date | null {
    const parts = raw.split('/');
    if (parts.length !== 3) return null;

    const day   = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const year  = parseInt(parts[2], 10);

    if (isNaN(day) || isNaN(month) || isNaN(year)) return null;

    const d = new Date(year, month, day);
    // Validate
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
      return null;
    }
    return d;
  }

  /**
   * Parse Italian-locale amount strings.
   *   "-1.234,56"  →  -1234.56
   *   "1.674,00"   →   1674.00
   *   "-283,99"    →  -283.99
   */
  private parseAmount(raw: string): number {
    // Remove surrounding quotes that PapaParse might leave
    const cleaned = raw.replace(/^"(.+)"$/, '$1');
    // Remove thousand-separator dots, replace decimal comma with dot
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    return parseFloat(normalized);
  }

  /**
   * Generate a stable, deterministic ID from the transaction content so that
   * the same transaction always produces the same ID regardless of when or
   * how many times the CSV is loaded — enabling correct deduplication in merge.
   *
   * Uses djb2 XOR hashing over the concatenated key fields.
   * The `details` column from Intesa Sanpaolo always contains a unique
   * reference code or timestamp, so collisions are practically impossible.
   */
  private stableId(date: Date, desc: string, details: string, amount: number): string {
    const raw =
      `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` +
      `|${desc}|${details}|${amount.toFixed(2)}`;

    let h = 5381;
    for (let i = 0; i < raw.length; i++) {
      h = Math.imul(h, 31) ^ raw.charCodeAt(i);
      h = h | 0; // keep 32-bit signed integer
    }
    return 'txn_' + (h >>> 0).toString(36); // unsigned hex-ish string
  }
}
