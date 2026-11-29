import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppStateService } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';
import { FilterState } from '../../models/transaction.model';

@Component({
  selector: 'app-filters',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="filters-bar card animate-fade-up">
      <div class="filters-header">
        <h3>🔍 {{ ui.t('filter.title') }}</h3>
        <div class="filters-actions">
          <span class="results-count">
            {{ state.filteredTransactions().length }} / {{ state.transactions().length }}
            {{ ui.t('stat.transactions') }}
          </span>
          <button class="btn btn--ghost btn--sm" (click)="reset()">{{ ui.t('filter.reset') }}</button>
        </div>
      </div>

      <div class="filters-grid">
        <!-- Ricerca testuale -->
        <div class="filter-group">
          <label>{{ ui.t('filter.search') }}</label>
          <input
            class="input"
            type="text"
            [placeholder]="ui.t('filter.search_placeholder')"
            [ngModel]="filters().searchText"
            (ngModelChange)="update({ searchText: $event })"
          />
        </div>

        <!-- Dal -->
        <div class="filter-group">
          <label>{{ ui.t('filter.from') }}</label>
          <input
            class="input"
            type="date"
            [ngModel]="filters().dateFrom"
            (ngModelChange)="update({ dateFrom: $event || null })"
          />
        </div>

        <!-- Al -->
        <div class="filter-group">
          <label>{{ ui.t('filter.to') }}</label>
          <input
            class="input"
            type="date"
            [ngModel]="filters().dateTo"
            (ngModelChange)="update({ dateTo: $event || null })"
          />
        </div>

        <!-- Categoria -->
        <div class="filter-group">
          <label>{{ ui.t('filter.category') }}</label>
          <select
            class="select"
            [ngModel]="filters().categories[0] || ''"
            (ngModelChange)="update({ categories: $event ? [$event] : [] })"
          >
            <option value="">{{ ui.t('filter.all_categories') }}</option>
            @for (cat of state.allCategories(); track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
        </div>

        <!-- Min -->
        <div class="filter-group">
          <label>{{ ui.t('filter.min_amount') }}</label>
          <input
            class="input"
            type="number"
            min="0"
            placeholder="0"
            [ngModel]="filters().amountMin"
            (ngModelChange)="update({ amountMin: $event !== '' ? +$event : null })"
          />
        </div>

        <!-- Max -->
        <div class="filter-group">
          <label>{{ ui.t('filter.max_amount') }}</label>
          <input
            class="input"
            type="number"
            min="0"
            placeholder="∞"
            [ngModel]="filters().amountMax"
            (ngModelChange)="update({ amountMax: $event !== '' ? +$event : null })"
          />
        </div>
      </div>

      <!-- Filtri rapidi -->
      <div class="filter-toggles">
        <button
          class="toggle-btn"
          [class.active]="filters().onlyExpenses"
          (click)="toggleExpenses()"
        >{{ ui.t('filter.only_expenses') }}</button>

        <button
          class="toggle-btn"
          [class.active]="filters().onlyIncome"
          (click)="toggleIncome()"
        >{{ ui.t('filter.only_income') }}</button>

        <button class="toggle-btn" (click)="preset('thisMonth')">{{ ui.t('filter.this_month') }}</button>
        <button class="toggle-btn" (click)="preset('lastMonth')">{{ ui.t('filter.last_month') }}</button>
        <button class="toggle-btn" (click)="preset('last3')">{{ ui.t('filter.last_3') }}</button>
        <button class="toggle-btn" (click)="preset('thisYear')">{{ ui.t('filter.this_year') }}</button>
      </div>
    </div>
  `,
  styles: [`
    .filters-bar { margin-bottom: 20px; padding: 20px 24px; }

    .filters-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;

      h3 { font-size: 15px; font-weight: 700; }
    }

    .filters-actions { display: flex; align-items: center; gap: 12px; }

    .results-count { font-size: 12px; color: var(--text-muted); font-weight: 500; }

    .filters-grid {
      display: grid;
      grid-template-columns: 2fr repeat(5, 1fr);
      gap: 12px;
      margin-bottom: 14px;

      @media (max-width: 1100px) { grid-template-columns: repeat(3, 1fr); }
      @media (max-width: 700px)  { grid-template-columns: 1fr 1fr; }
      @media (max-width: 480px)  { grid-template-columns: 1fr; }
    }

    .filter-group { display: flex; flex-direction: column; }

    .filter-toggles {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid var(--border);
    }

    .toggle-btn {
      background: var(--bg-input);
      border: 1px solid var(--border);
      border-radius: 100px;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      padding: 5px 14px;
      cursor: pointer;
      transition: all var(--transition);

      &:hover { border-color: var(--accent); color: var(--text-primary); }

      &.active {
        background: var(--accent-glow);
        border-color: var(--accent);
        color: var(--accent);
        font-weight: 600;
      }
    }
  `],
})
export class FiltersComponent {
  state = inject(AppStateService);
  ui    = inject(UiService);

  filters = this.state.filters;

  update(partial: Partial<FilterState>): void { this.state.updateFilter(partial); }
  reset(): void { this.state.resetFilters(); }

  toggleExpenses(): void {
    this.update({ onlyExpenses: !this.filters().onlyExpenses, onlyIncome: false });
  }
  toggleIncome(): void {
    this.update({ onlyIncome: !this.filters().onlyIncome, onlyExpenses: false });
  }

  preset(type: 'thisMonth' | 'lastMonth' | 'last3' | 'thisYear'): void {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const pad = (n: number) => String(n).padStart(2, '0');
    const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let dateFrom: string, dateTo: string;
    if (type === 'thisMonth') {
      dateFrom = `${y}-${pad(m + 1)}-01`;
      dateTo   = iso(new Date(y, m + 1, 0));
    } else if (type === 'lastMonth') {
      const lm = m === 0 ? 11 : m - 1, ly = m === 0 ? y - 1 : y;
      dateFrom = `${ly}-${pad(lm + 1)}-01`;
      dateTo   = iso(new Date(ly, lm + 1, 0));
    } else if (type === 'last3') {
      dateFrom = iso(new Date(y, m - 2, 1));
      dateTo   = iso(new Date(y, m + 1, 0));
    } else {
      dateFrom = `${y}-01-01`;
      dateTo   = `${y}-12-31`;
    }
    this.update({ dateFrom, dateTo });
  }
}
