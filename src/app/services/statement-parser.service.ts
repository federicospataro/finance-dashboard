import { Injectable, inject } from '@angular/core';
import Papa from 'papaparse';
import { Transaction } from '../models/transaction.model';
import { CategorizationService } from './categorization.service';
import { Row, isHeaderRow, mapStatementRows } from './statement-mapper';

/**
 * Imports an Intesa Sanpaolo statement.
 *
 * Accepted formats:
 *  - Excel  `.xlsx` / `.xlsm` / `.xls`  (the file downloaded from the home
 *    banking app – no manual conversion needed)
 *  - CSV    `.csv` (kept for backward compatibility)
 *
 * Both are reduced to a matrix of rows and then mapped by
 * `mapStatementRows`, so the parsing rules live in one single place.
 */
@Injectable({ providedIn: 'root' })
export class StatementParserService {
  private readonly categorization = inject(CategorizationService);

  /** Read a File (Excel or CSV) and return normalised transactions */
  async parseFile(file: File): Promise<Transaction[]> {
    const name = file.name.toLowerCase();

    if (name.endsWith('.xlsx') || name.endsWith('.xlsm') || name.endsWith('.xls')) {
      return this.parseExcel(await this.readArrayBuffer(file));
    }
    if (name.endsWith('.csv') || name.endsWith('.txt')) {
      return this.parseCsv(await this.readText(file));
    }

    throw new Error('Formato non supportato: carica un file Excel (.xlsx) o CSV (.csv).');
  }

  /** Parse a raw CSV string */
  parseCsv(content: string): Transaction[] {
    // Strip the UTF-8 BOM that our own "Esporta CSV" adds for Excel
    const clean = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;

    const result = Papa.parse<string[]>(clean, {
      skipEmptyLines: 'greedy',
    });

    return this.map(result.data as Row[]);
  }

  /**
   * Parse an Excel workbook.
   * SheetJS is loaded lazily (`import('xlsx')`) so it does not bloat the
   * initial bundle: CSV-only users never download it.
   */
  async parseExcel(buffer: ArrayBuffer): Promise<Transaction[]> {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });

    let lastError: unknown = null;

    // Use the first sheet that actually contains the transaction table
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;

      const rows = XLSX.utils.sheet_to_json<Row>(sheet, {
        header: 1,
        raw: true,
        defval: null,
        blankrows: false,
      }) as Row[];

      if (!rows.some((row) => isHeaderRow(row))) continue;

      try {
        return this.map(rows);
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error(
          'Formato non riconosciuto: nessun foglio contiene le colonne Data · Operazione · Importo.'
        );
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private map(rows: Row[]): Transaction[] {
    return mapStatementRows(rows, {
      categorize: (description, details) => this.categorization.categorize(description, details),
    });
  }

  private readText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Impossibile leggere il file.'));
      reader.readAsText(file, 'utf-8');
    });
  }

  private readArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Impossibile leggere il file.'));
      reader.readAsArrayBuffer(file);
    });
  }
}
