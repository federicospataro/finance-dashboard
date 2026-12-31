import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppStateService, formatEur } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';
import { getCategoryColor } from '../../services/categorization.service';
import { shortDateLabel } from '../../utils/date.utils';
import { RecurringItem } from '../../services/recurring-analyzer';

/**
 * "Spese ricorrenti mensili" panel: detects the monthly recurring EXPENSES
 * (subscriptions, bills, rent…) and sums the fixed monthly amount.
 */
@Component({
  selector: 'app-recurring',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="recurring-section">
      <div class="section-header">
        <div>
          <h2>💸 {{ ui.t('recurring.title') }}</h2>
          <p class="section-subtitle">{{ ui.t('recurring.subtitle') }}</p>
        </div>
      </div>

      <!-- Summary cards -->
      <div class="stats-grid stagger">
        <div class="stat-card card card--glow accent-red">
          <div class="stat-top">
            <span class="stat-icon">📅</span>
            <span class="stat-label">{{ ui.t('recurring.monthly_expenses') }}</span>
          </div>
          <div class="stat-value">{{ formatEur(summary().monthlyExpenses) }}</div>
          <div class="stat-change neutral">
            <span class="change-label">{{ ui.t('recurring.per_month') }}</span>
          </div>
        </div>

        <div class="stat-card card card--glow accent-purple">
          <div class="stat-top">
            <span class="stat-icon">🗓️</span>
            <span class="stat-label">{{ ui.t('recurring.yearly_expenses') }}</span>
          </div>
          <div class="stat-value">{{ formatEur(summary().yearlyExpenses) }}</div>
          <div class="stat-change neutral">
            <span class="change-label">&times; 12</span>
          </div>
        </div>

        <div class="stat-card card card--glow accent-blue">
          <div class="stat-top">
            <span class="stat-icon">🔁</span>
            <span class="stat-label">{{ ui.t('recurring.found') }}</span>
          </div>
          <div class="stat-value">{{ summary().activeCount }}</div>
          <div class="stat-change neutral">
            @if (summary().uncertainCount > 0) {
              <span class="change-label">{{ summary().uncertainCount }} {{ ui.t('recurring.uncertain') }}</span>
            } @else {
              <span class="change-label">{{ ui.t('recurring.series') }}</span>
            }
          </div>
        </div>
      </div>

      <p class="recurring-note">ℹ️ {{ ui.t('recurring.note') }}</p>

      @if (items().length === 0) {
        <div class="card empty">{{ ui.t('recurring.empty') }}</div>
      } @else {
        <div class="card group animate-fade-up">
          <h3 class="group-title">
            {{ ui.t('recurring.list_title') }}
            <span class="group-count">{{ items().length }}</span>
            @if (items().length > summary().activeCount) {
              <span class="group-extra">
                ({{ summary().activeCount }} {{ ui.t('recurring.series') }})
              </span>
            }
          </h3>

          @for (item of items(); track item.key) {
            <div class="rec-row" [class.is-inactive]="!item.active" [class.is-uncertain]="item.active && !item.reliable">
              <div class="rec-main">
                <div class="rec-head">
                  <span class="rec-label" [title]="item.description">{{ item.label }}</span>
                  <span
                    class="cat-badge"
                    [style.background]="getCategoryColor(item.category) + '1a'"
                    [style.color]="getCategoryColor(item.category)"
                    [style.border-color]="getCategoryColor(item.category) + '44'"
                  >{{ item.category }}</span>
                  @if (!item.active) {
                    <span class="tag tag--off">{{ ui.t('recurring.stopped') }}</span>
                  } @else if (!item.reliable) {
                    <span class="tag tag--warn">{{ ui.t('recurring.to_verify') }}</span>
                  }
                </div>
                <div class="rec-meta">
                  {{ item.occurrences }} {{ ui.t('recurring.occurrences') }}
                  · {{ formatDate(item.firstDate) }} → {{ formatDate(item.lastDate) }}
                  @if (item.active) {
                    · {{ ui.t('recurring.next') }} {{ formatDate(item.nextDate) }}
                  }
                </div>
              </div>

              <div class="rec-amounts">
                <span class="rec-amount negative">{{ formatEur(item.amount, true) }}</span>
                @if (!item.amountStable) {
                  <span class="rec-range">{{ formatEur(rangeLow(item)) }} – {{ formatEur(rangeHigh(item)) }}</span>
                }
                <span class="rec-every">
                  {{ ui.t('recurring.every_about') }} {{ item.intervalDays }} {{ ui.t('recurring.days') }}
                </span>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .recurring-section { margin-bottom: 32px; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;

      @media (max-width: 1000px) { grid-template-columns: repeat(2, 1fr); }
      @media (max-width: 600px)  { grid-template-columns: 1fr; }
    }

    .stat-card {
      position: relative;
      overflow: hidden;
      transition: transform var(--transition);

      &:hover { transform: translateY(-2px); }

      &::before {
        content: '';
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 3px;
        opacity: 0.8;
      }
      &.accent-red::before    { background: var(--red); }
      &.accent-purple::before { background: var(--accent); }
      &.accent-blue::before   { background: var(--blue); }
    }

    .stat-top {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
    }

    .stat-icon {
      font-size: 1.2rem;
      width: 34px; height: 34px;
      display: flex; align-items: center; justify-content: center;
      background: var(--bg-input);
      border-radius: var(--radius-sm);
    }

    .stat-label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .stat-value {
      font-size: 1.6rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      color: var(--text-primary);
      margin-bottom: 10px;
      line-height: 1;
    }

    .stat-change {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);

      .change-label { font-weight: 400; }
    }

    .recurring-note {
      font-size: 12px;
      color: var(--text-muted);
      margin: 16px 0 18px;
    }

    .empty {
      text-align: center;
      padding: 48px;
      color: var(--text-muted);
      font-size: 14px;
    }

    .group { padding: 20px 24px; margin-bottom: 16px; }

    .group-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      margin-bottom: 12px;
    }

    .group-extra { font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: none; letter-spacing: 0; }

    .group-count {
      font-size: 11px;
      font-weight: 700;
      color: var(--accent);
      background: var(--accent-glow);
      border-radius: 100px;
      padding: 1px 8px;
    }

    .rec-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 12px 0;
      border-top: 1px solid var(--border);

      &:first-of-type { border-top: none; }
      &.is-inactive   { opacity: 0.55; }
    }

    .rec-main { min-width: 0; }

    .rec-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 4px;
    }

    .rec-label {
      font-size: 14px;
      font-weight: 700;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 420px;
    }

    .cat-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border-radius: 100px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid;
      white-space: nowrap;
    }

    .tag {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-radius: 100px;
      padding: 2px 8px;

      &.tag--warn { color: #f59e0b; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); }
      &.tag--off  { color: var(--text-muted); background: var(--bg-input); border: 1px solid var(--border); }
    }

    .rec-meta { font-size: 12px; color: var(--text-muted); }

    .rec-amounts {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .rec-amount {
      font-size: 15px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;

      &.negative { color: var(--red); }
    }

    .rec-range { font-size: 11px; color: var(--text-muted); }
    .rec-every { font-size: 11px; color: var(--text-secondary); font-weight: 600; }

    @media (max-width: 600px) {
      .stat-card { padding: 16px; }
      .stat-top { margin-bottom: 10px; }
      .stat-icon { width: 30px; height: 30px; font-size: 1.05rem; }
      .stat-value { font-size: 1.45rem; margin-bottom: 8px; }
    }

    @media (max-width: 640px) {
      .rec-row { flex-direction: column; align-items: flex-start; }
      .rec-amounts { align-items: flex-start; }
    }
  `],
})
export class RecurringComponent {
  readonly state = inject(AppStateService);
  readonly ui    = inject(UiService);

  readonly formatEur = formatEur;
  readonly getCategoryColor = getCategoryColor;

  readonly summary = computed(() => this.state.recurringSummary());
  readonly items   = computed(() => this.state.recurringItems());

  /** Smallest absolute amount of the series */
  rangeLow(item: RecurringItem): number {
    return Math.min(Math.abs(item.amountMin), Math.abs(item.amountMax));
  }

  /** Biggest absolute amount of the series */
  rangeHigh(item: RecurringItem): number {
    return Math.max(Math.abs(item.amountMin), Math.abs(item.amountMax));
  }

  formatDate(d: Date): string {
    return shortDateLabel(d, this.ui.lang());
  }
}
