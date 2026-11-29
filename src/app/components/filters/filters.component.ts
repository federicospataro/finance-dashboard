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
            {{ state.filteredTransactions().length }} / {{ state.periodTransactions().length }}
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

        <button
          class="toggle-btn"
          [class.active]="filters().showExcluded"
          (click)="toggleExcludedVisibility()"
        >
          👁 {{ filters().showExcluded ? ui.t('filter.show_excluded') : ui.t('filter.hide_excluded') }}
          @if (state.excludedCount() > 0) { ({{ state.excludedCount() }}) }
        </button>

        <button
          class="toggle-btn"
          [disabled]="state.excludedCount() === 0"
          (click)="state.includeAll()"
        >♻️ {{ ui.t('table.include_all') }}</button>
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
      grid-template-columns: 2fr repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 14px;

      @media (max-width: 1100px) { grid-template-columns: repeat(2, 1fr); }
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

      &:disabled {
        opacity: 0.4;
        cursor: not-allowed;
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

  toggleExcludedVisibility(): void {
    this.update({ showExcluded: !this.filters().showExcluded });
  }
}
