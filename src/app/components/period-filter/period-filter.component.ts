import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppStateService } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';
import { PeriodPreset } from '../../models/transaction.model';
import { toLocalISODate } from '../../utils/date.utils';

/**
 * Global period selector.
 * It is rendered once, above the routed content, so every section
 * (dashboard, insights, charts, transactions) always shows the same range.
 */
@Component({
  selector: 'app-period-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="period-bar card animate-fade-up" [class.is-active]="state.hasCustomPeriod()">
      <div class="period-head">
        <span class="period-title">🗓 {{ ui.t('period.title') }}</span>
        <span class="period-range">{{ state.periodLabel() }}</span>
        @if (state.hasCustomPeriod()) {
          <span class="period-badge">{{ ui.t('period.active') }}</span>
        }
      </div>

      <div class="period-chips">
        <button
          class="chip"
          [class.active]="state.period().preset === 'all'"
          (click)="state.setPeriodPreset('all')"
        >{{ ui.t('period.all') }}</button>

        @for (p of presets; track p.id) {
          <button
            class="chip"
            [class.active]="state.period().preset === p.id"
            (click)="state.setPeriodPreset(p.id)"
          >{{ ui.t(p.labelKey) }}</button>
        }
      </div>

      <div class="period-custom">
        <label class="date-field">
          <span>{{ ui.t('period.from') }}</span>
          <input
            class="input input--date"
            type="date"
            [ngModel]="state.period().from || ''"
            (ngModelChange)="onFrom($event)"
            [min]="minDate()"
            [max]="maxDate()"
          />
        </label>
        <label class="date-field">
          <span>{{ ui.t('period.to') }}</span>
          <input
            class="input input--date"
            type="date"
            [ngModel]="state.period().to || ''"
            (ngModelChange)="onTo($event)"
            [min]="minDate()"
            [max]="maxDate()"
          />
        </label>

        @if (state.hasCustomPeriod()) {
          <button class="btn btn--ghost btn--sm" (click)="state.resetPeriod()">
            ✕ {{ ui.t('period.reset') }}
          </button>
        }
      </div>

      <div class="period-meta">
        <span class="period-count">
          <strong>{{ state.analyticsTransactions().length }}</strong>
          {{ ui.t('period.summary') }}
        </span>

        @if (state.excludedCount() > 0) {
          <button class="btn btn--ghost btn--sm excluded-pill" (click)="state.includeAll()">
            🚫 {{ state.excludedCount() }} {{ ui.t('table.excluded') }} · {{ ui.t('table.include_all') }}
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .period-bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px 18px;
      padding: 12px 18px;
      margin-bottom: 20px;

      &.is-active { border-color: var(--accent); box-shadow: var(--shadow-glow); }
    }

    .period-head {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .period-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
    }

    .period-range { font-size: 12px; font-weight: 600; color: var(--text-primary); }

    .period-badge {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--accent);
      background: var(--accent-glow);
      border: 1px solid var(--accent);
      border-radius: 100px;
      padding: 2px 8px;
    }

    .period-chips { display: flex; flex-wrap: wrap; gap: 6px; }

    .chip {
      background: var(--bg-input);
      border: 1px solid var(--border);
      border-radius: 100px;
      color: var(--text-secondary);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      padding: 5px 12px;
      cursor: pointer;
      transition: all var(--transition);
      white-space: nowrap;

      &:hover { border-color: var(--accent); color: var(--text-primary); }

      &.active {
        background: var(--accent-glow);
        border-color: var(--accent);
        color: var(--accent);
        font-weight: 700;
      }
    }

    .period-custom {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      flex-wrap: wrap;
    }

    .date-field {
      display: flex;
      flex-direction: column;
      gap: 3px;

      span {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
      }
    }

    .input--date {
      padding: 5px 8px;
      font-size: 12px;
      min-width: 130px;
    }

    .period-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-left: auto;
      flex-wrap: wrap;
    }

    .period-count { font-size: 12px; color: var(--text-muted); }
    .period-count strong { color: var(--text-primary); }

    .excluded-pill { font-size: 11px; color: var(--red); }

    /* ── Mobile: barra compatta ─────────────────────────────────────────── */
    @media (max-width: 768px) {
      .period-bar {
        padding: 10px 12px;
        gap: 8px 10px;
        margin-bottom: 12px;
      }

      .period-head { width: 100%; gap: 6px; }
      .period-title { font-size: 11px; }
      .period-range { font-size: 11px; }

      .period-chips { gap: 5px; width: 100%; }
      .chip { font-size: 11px; padding: 4px 10px; }

      .period-custom {
        width: 100%;
        align-items: flex-end;
        gap: 6px;
      }

      .date-field { flex: 1 1 130px; }
      .input--date { min-width: 0; width: 100%; font-size: 11px; padding: 4px 6px; }

      .period-meta {
        margin-left: 0;
        width: 100%;
        justify-content: space-between;
      }
      .period-count { font-size: 11px; }
    }
  `],
})
export class PeriodFilterComponent {
  readonly state = inject(AppStateService);
  readonly ui    = inject(UiService);

  readonly presets: { id: PeriodPreset; labelKey: string }[] = [
    { id: 'thisMonth', labelKey: 'period.this_month' },
    { id: 'lastMonth', labelKey: 'period.last_month' },
    { id: 'last3',     labelKey: 'period.last_3' },
    { id: 'last6',     labelKey: 'period.last_6' },
    { id: 'thisYear',  labelKey: 'period.this_year' },
  ];

  readonly minDate = computed(() => {
    const from = this.state.dateRange().from;
    return from ? toLocalISODate(from) : '';
  });

  readonly maxDate = computed(() => {
    const to = this.state.dateRange().to;
    return to ? toLocalISODate(to) : '';
  });

  onFrom(value: string): void {
    this.state.setPeriodRange(value || null, this.state.period().to);
  }

  onTo(value: string): void {
    this.state.setPeriodRange(this.state.period().from, value || null);
  }
}
