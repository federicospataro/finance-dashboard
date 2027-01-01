import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppStateService, formatEur } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';
import { Transaction } from '../../models/transaction.model';
import { getCategoryColor } from '../../services/categorization.service';
import { ViewportService } from '../../services/viewport.service';

type SortField = 'date' | 'description' | 'amount' | 'category';
type SortDir   = 'asc' | 'desc';
const PAGE_SIZES = [25, 50, 100];

@Component({
  selector: 'app-transactions-table',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="table-section animate-fade-up">

      <!-- Header -->
      <div class="table-header">
        <div>
          <h3>{{ ui.t('table.title') }}</h3>
          <p class="table-subtitle">
            {{ ui.t('table.showing') }} {{ startIndex() + 1 }}–{{ endIndex() }}
            {{ ui.t('table.of') }} {{ state.filteredTransactions().length }}
          </p>
        </div>
        <select class="select" style="width:auto" [(ngModel)]="pageSize" (ngModelChange)="goToPage(0)">
          @for (s of pageSizes; track s) {
            <option [value]="s">{{ s }} {{ ui.t('table.per_page') }}</option>
          }
        </select>
      </div>

      <!-- Mobile: ordinamento (la tabella a colonne resta su desktop) -->
      @if (isMobile()) {
        <div class="mobile-sort">
          <span class="ms-label">{{ ui.t('table.sort_by') }}</span>
          <select
            class="select ms-select"
            [ngModel]="sortField()"
            (ngModelChange)="setSortField($event)"
          >
            @for (col of columns(); track col.field) {
              <option [value]="col.field">{{ col.label }}</option>
            }
          </select>
          <button class="btn btn--ghost btn--sm" (click)="toggleSortDir()" [title]="ui.t('table.sort_dir')">
            {{ sortDir() === 'asc' ? '↑' : '↓' }}
          </button>
        </div>
      }

      <!-- Table (desktop) -->
      @if (!isMobile()) {
      <div class="table-wrap">
        <table class="txn-table">
          <thead>
            <tr>
              <th class="col-check" [title]="ui.t('table.exclude')">✓</th>
              @for (col of columns(); track col.field) {
                <th
                  [class.sortable]="col.sortable"
                  [class.sorted]="sortField() === col.field"
                  (click)="col.sortable && sort(col.field)"
                >
                  {{ col.label }}
                  @if (col.sortable) {
                    <span class="sort-icon">
                      {{ sortField() === col.field ? (sortDir() === 'asc' ? '↑' : '↓') : '↕' }}
                    </span>
                  }
                </th>
              }
              <th>{{ ui.t('table.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            @if (pagedTransactions().length === 0) {
              <tr>
                <td colspan="6" class="empty-row">{{ ui.t('table.no_results') }}</td>
              </tr>
            }
            @for (txn of pagedTransactions(); track txn.id) {
              <tr class="txn-row" [class.editing]="editingId() === txn.id" [class.excluded]="txn.excluded">
                <!-- Includi / escludi -->
                <td class="col-check">
                  <input
                    type="checkbox"
                    class="exclude-check"
                    [checked]="!txn.excluded"
                    (change)="state.toggleExcluded(txn.id)"
                    [title]="ui.t('table.exclude')"
                  />
                </td>

                <!-- Data -->
                <td class="col-date">
                  {{ formatDate(txn.date) }}
                  @if (txn.excluded) {
                    <span class="excluded-badge">{{ ui.t('table.excluded') }}</span>
                  }
                </td>

                <!-- Descrizione -->
                <td class="col-desc">
                  <span class="txn-desc" [title]="txn.details">{{ txn.description }}</span>
                  @if (txn.details && txn.details !== txn.description) {
                    <span class="txn-details">
                      {{ txn.details | slice:0:60 }}{{ txn.details.length > 60 ? '…' : '' }}
                    </span>
                  }
                </td>

                <!-- Importo -->
                <td class="col-amount" [class.positive]="txn.amount > 0" [class.negative]="txn.amount < 0">
                  {{ formatEur(txn.amount, true) }}
                </td>

                <!-- Categoria -->
                <td class="col-cat">
                  @if (editingId() === txn.id) {
                    <select
                      class="select select--inline"
                      [(ngModel)]="editingCategory"
                      (blur)="saveEdit(txn)"
                      (keydown.enter)="saveEdit(txn)"
                      (keydown.escape)="cancelEdit()"
                    >
                      @for (cat of state.allCategories(); track cat) {
                        <option [value]="cat">{{ cat }}</option>
                      }
                    </select>
                  } @else {
                    <span
                      class="cat-badge"
                      [style.background]="getCategoryColor(txn.category) + '1a'"
                      [style.color]="getCategoryColor(txn.category)"
                      [style.border-color]="getCategoryColor(txn.category) + '44'"
                      (click)="startEdit(txn)"
                      [title]="ui.t('table.edit_category')"
                    >{{ txn.category }}</span>
                  }
                </td>

                <!-- Azioni -->
                <td class="col-actions">
                  @if (editingId() === txn.id) {
                    <button class="btn btn--sm btn--primary" (click)="saveEdit(txn)">{{ ui.t('table.save') }}</button>
                    <button class="btn btn--sm btn--ghost"   (click)="cancelEdit()">{{ ui.t('table.cancel') }}</button>
                  } @else {
                    <button class="btn btn--sm btn--ghost btn--icon" (click)="startEdit(txn)" [title]="ui.t('table.edit_category')">✏️</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      } @else {
        <!-- Mobile: cards — everything visible, no horizontal scrolling -->
        @if (pagedTransactions().length === 0) {
          <div class="empty-cards">{{ ui.t('table.no_results') }}</div>
        }

        <div class="txn-cards">
          @for (txn of pagedTransactions(); track txn.id) {
            <div class="txn-card" [class.excluded]="txn.excluded" [class.editing]="editingId() === txn.id">
              <!-- riga 1: includi · data · importo -->
              <div class="tc-row tc-head">
                <input
                  type="checkbox"
                  class="exclude-check"
                  [checked]="!txn.excluded"
                  (change)="state.toggleExcluded(txn.id)"
                  [title]="ui.t('table.exclude')"
                />
                <span class="tc-date">{{ formatDate(txn.date) }}</span>
                @if (txn.excluded) {
                  <span class="excluded-badge">{{ ui.t('table.excluded') }}</span>
                }
                <span class="tc-amount" [class.positive]="txn.amount > 0" [class.negative]="txn.amount < 0">
                  {{ formatEur(txn.amount, true) }}
                </span>
              </div>

              <!-- riga 2: descrizione + dettagli -->
              <div class="tc-body">
                <span class="tc-desc">{{ txn.description }}</span>
                @if (txn.details && txn.details !== txn.description) {
                  <span class="tc-details">
                    {{ txn.details | slice:0:90 }}{{ txn.details.length > 90 ? '…' : '' }}
                  </span>
                }
              </div>

              <!-- riga 3: categoria (tocca per modificare) -->
              <div class="tc-row tc-foot">
                @if (editingId() === txn.id) {
                  <select
                    class="select select--inline"
                    [(ngModel)]="editingCategory"
                    (blur)="saveEdit(txn)"
                    (keydown.enter)="saveEdit(txn)"
                    (keydown.escape)="cancelEdit()"
                  >
                    @for (cat of state.allCategories(); track cat) {
                      <option [value]="cat">{{ cat }}</option>
                    }
                  </select>
                  <button class="btn btn--sm btn--primary" (click)="saveEdit(txn)">{{ ui.t('table.save') }}</button>
                  <button class="btn btn--sm btn--ghost" (click)="cancelEdit()">{{ ui.t('table.cancel') }}</button>
                } @else {
                  <span
                    class="cat-badge"
                    [style.background]="getCategoryColor(txn.category) + '1a'"
                    [style.color]="getCategoryColor(txn.category)"
                    [style.border-color]="getCategoryColor(txn.category) + '44'"
                    (click)="startEdit(txn)"
                    [title]="ui.t('table.edit_category')"
                  >{{ txn.category }}</span>
                  <button class="btn btn--sm btn--ghost btn--icon" (click)="startEdit(txn)" [title]="ui.t('table.edit_category')">✏️</button>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- Pagination -->
      @if (totalPages() > 1) {
        <div class="pagination">
          <button class="btn btn--ghost btn--sm" [disabled]="currentPage() === 0" (click)="goToPage(0)">«</button>
          <button class="btn btn--ghost btn--sm" [disabled]="currentPage() === 0" (click)="goToPage(currentPage() - 1)">‹</button>

          @for (p of visiblePages(); track p) {
            <button
              class="btn btn--sm"
              [class.btn--primary]="p === currentPage()"
              [class.btn--ghost]="p !== currentPage()"
              (click)="goToPage(p)"
            >{{ p + 1 }}</button>
          }

          <button class="btn btn--ghost btn--sm" [disabled]="currentPage() === totalPages() - 1" (click)="goToPage(currentPage() + 1)">›</button>
          <button class="btn btn--ghost btn--sm" [disabled]="currentPage() === totalPages() - 1" (click)="goToPage(totalPages() - 1)">»</button>

          <span class="page-info">
            {{ ui.t('table.page') }} {{ currentPage() + 1 }} {{ ui.t('table.of_pages') }} {{ totalPages() }}
          </span>
        </div>
      }
    </div>
  `,
  styles: [`
    .table-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 16px;

      h3 { font-size: 15px; font-weight: 700; }
    }

    .table-subtitle { font-size: 12px; color: var(--text-muted); margin-top: 2px; }

    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      margin-bottom: 16px;
    }

    .txn-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;

      thead tr { border-bottom: 1px solid var(--border); }

      th {
        padding: 12px 16px;
        text-align: left;
        font-size: 11px;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        background: var(--bg-secondary);
        white-space: nowrap;
        user-select: none;

        &.sortable { cursor: pointer; &:hover { color: var(--text-primary); } }
        &.sorted   { color: var(--accent); }
      }

      .sort-icon { margin-left: 4px; font-size: 10px; opacity: 0.6; }

      tbody tr {
        border-bottom: 1px solid var(--border);
        transition: background var(--transition);

        &:last-child { border-bottom: none; }
        &:hover      { background: var(--bg-card-hover); }
        &.editing    { background: var(--accent-glow); }

        /* Temporarily excluded from every report */
        &.excluded {
          background: repeating-linear-gradient(
            135deg,
            transparent,
            transparent 6px,
            rgba(148, 163, 184, 0.07) 6px,
            rgba(148, 163, 184, 0.07) 12px
          );
        }

        &.excluded td { color: var(--text-muted); }
      }

      td { padding: 12px 16px; vertical-align: middle; }
    }

    .col-check {
      width: 42px;
      min-width: 42px;
      text-align: center;
      padding-left: 12px !important;
      padding-right: 0 !important;
    }

    .exclude-check {
      width: 16px;
      height: 16px;
      accent-color: var(--accent);
      cursor: pointer;
    }

    .excluded-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 100px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--red);
      background: rgba(244, 63, 94, 0.12);
      border: 1px solid rgba(244, 63, 94, 0.35);
      vertical-align: middle;
    }

    .col-date   { white-space: nowrap; color: var(--text-secondary); font-size: 12px; min-width: 90px; }
    .col-desc   { min-width: 200px; max-width: 320px; }
    .col-amount { white-space: nowrap; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; min-width: 110px; }
    .col-cat    { min-width: 160px; }
    .col-actions { white-space: nowrap; min-width: 80px; }

    .positive { color: var(--green); }
    .negative { color: var(--red); }

    .txn-desc {
      display: block;
      font-weight: 500;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 300px;
    }

    .txn-details {
      display: block;
      font-size: 11px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 300px;
      margin-top: 2px;
    }

    .cat-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: 100px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid;
      cursor: pointer;
      transition: opacity var(--transition);
      white-space: nowrap;

      &:hover { opacity: 0.7; }
    }

    .select--inline {
      padding: 4px 8px;
      font-size: 12px;
      border-radius: var(--radius-sm);
      min-width: 140px;
    }

    .empty-row {
      text-align: center;
      color: var(--text-muted);
      padding: 40px !important;
    }

    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      flex-wrap: wrap;

      .page-info { margin-left: 12px; font-size: 12px; color: var(--text-muted); }
    }

    /* ── Mobile: ordinamento + lista a card ─────────────────────────────── */
    .mobile-sort {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;

      .ms-label {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
      }

      .ms-select { flex: 1; min-width: 0; padding: 6px 10px; }
    }

    .txn-cards {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 16px;
    }

    .txn-card {
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      background: var(--bg-input);
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;

      &.editing { border-color: var(--accent); box-shadow: var(--shadow-glow); }

      &.excluded {
        background: repeating-linear-gradient(
          135deg,
          transparent,
          transparent 6px,
          rgba(148, 163, 184, 0.09) 6px,
          rgba(148, 163, 184, 0.09) 12px
        );

        .tc-desc, .tc-amount { color: var(--text-muted); text-decoration: line-through; }
      }
    }

    .tc-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .tc-head {
      .exclude-check { width: 18px; height: 18px; accent-color: var(--accent); flex-shrink: 0; }
    }

    .tc-date {
      font-size: 12px;
      color: var(--text-muted);
      white-space: nowrap;
    }

    .tc-amount {
      margin-left: auto;
      font-size: 15px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;

      &.positive { color: var(--green); }
      &.negative { color: var(--red); }
    }

    .tc-body {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }

    .tc-desc {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-primary);
      overflow-wrap: anywhere;
    }

    .tc-details {
      font-size: 11px;
      color: var(--text-muted);
      overflow-wrap: anywhere;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .tc-foot {
      flex-wrap: wrap;

      .cat-badge { font-size: 11px; }
      .btn--icon { margin-left: auto; }
    }

    .empty-cards {
      text-align: center;
      color: var(--text-muted);
      padding: 32px 16px;
      font-size: 13px;
    }
  `],
})
export class TransactionsTableComponent {
  state = inject(AppStateService);
  ui    = inject(UiService);

  /** < 768px: cards instead of the table */
  readonly isMobile = inject(ViewportService).isMobile;

  readonly formatEur       = formatEur;
  readonly getCategoryColor = getCategoryColor;
  readonly pageSizes        = PAGE_SIZES;

  // Computed columns array so labels react to lang changes
  columns = computed(() => [
    { field: 'date'        as SortField, label: this.ui.t('table.date'),        sortable: true },
    { field: 'description' as SortField, label: this.ui.t('table.description'), sortable: true },
    { field: 'amount'      as SortField, label: this.ui.t('table.amount'),      sortable: true },
    { field: 'category'    as SortField, label: this.ui.t('table.category'),    sortable: true },
  ]);

  sortField   = signal<SortField>('date');
  sortDir     = signal<SortDir>('desc');
  currentPage = signal(0);
  pageSize    = 25;
  editingId   = signal<string | null>(null);
  editingCategory = '';

  private sorted = computed<Transaction[]>(() => {
    const txns = [...this.state.filteredTransactions()];
    const f = this.sortField(), d = this.sortDir();
    return txns.sort((a, b) => {
      let cmp = 0;
      if (f === 'date')        cmp = a.date.getTime() - b.date.getTime();
      else if (f === 'amount') cmp = a.amount - b.amount;
      else                     cmp = a[f].localeCompare(b[f]);
      return d === 'asc' ? cmp : -cmp;
    });
  });

  startIndex = computed(() => this.currentPage() * this.pageSize);
  endIndex   = computed(() => Math.min(this.startIndex() + this.pageSize, this.state.filteredTransactions().length));

  pagedTransactions = computed<Transaction[]>(() =>
    this.sorted().slice(this.startIndex(), this.endIndex())
  );

  totalPages = computed(() =>
    Math.ceil(this.state.filteredTransactions().length / this.pageSize)
  );

  visiblePages = computed<number[]>(() => {
    const total = this.totalPages(), cur = this.currentPage();
    const start = Math.max(0, Math.min(cur - 2, total - 5));
    const end   = Math.min(total, start + 5);
    return Array.from({ length: end - start }, (_, i) => start + i);
  });

  sort(field: SortField): void {
    if (this.sortField() === field) this.sortDir.update((d) => d === 'asc' ? 'desc' : 'asc');
    else { this.sortField.set(field); this.sortDir.set('asc'); }
    this.currentPage.set(0);
  }

  /** Mobile sort selector */
  setSortField(field: SortField): void {
    this.sortField.set(field);
    this.currentPage.set(0);
  }

  toggleSortDir(): void {
    this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    this.currentPage.set(0);
  }

  goToPage(page: number): void {
    this.currentPage.set(Math.max(0, Math.min(page, this.totalPages() - 1)));
  }

  startEdit(txn: Transaction): void {
    this.editingId.set(txn.id);
    this.editingCategory = txn.category;
  }

  saveEdit(txn: Transaction): void {
    if (this.editingCategory && this.editingCategory !== txn.category)
      this.state.updateTransactionCategory(txn.id, this.editingCategory);
    this.editingId.set(null);
  }

  cancelEdit(): void { this.editingId.set(null); }

  formatDate(d: Date): string {
    const locale = this.ui.lang() === 'it' ? 'it-IT' : 'en-GB';
    return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
