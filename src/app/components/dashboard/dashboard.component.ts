import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AppStateService, formatEur } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="dashboard-section">
      <div class="section-header">
        <div>
          <h2>{{ ui.t('section.overview') }}</h2>
          <p class="section-subtitle">
            {{ state.analyticsTransactions().length }} {{ ui.t('stat.active_txns') }}
            @if (state.periodLabel()) { · {{ state.periodLabel() }} }
          </p>
        </div>
      </div>

      <div class="stats-grid stagger">

        <!-- ── Saldo Attuale (manual input) ─────────────────────────────── -->
        <div class="stat-card card card--glow accent-purple">
          <div class="stat-top">
            <span class="stat-icon">🏦</span>
            <span class="stat-label">{{ ui.t('stat.actual_balance') }}</span>
            @if (state.balanceAdjustment() !== 0) {
              <span class="sim-badge">{{ ui.t('stat.simulated') }}</span>
            }
          </div>

          @if (!editingBalance()) {
            <!-- Display mode -->
            <div
              class="stat-value clickable"
              (click)="startEdit()"
              [title]="ui.t('stat.balance_hint')"
            >
              @if (state.manualBalance() !== null) {
                {{ formatEur(state.currentBalance()) }}
              } @else {
                <span class="not-set">{{ ui.t('stat.not_set') }}</span>
              }
            </div>

            @if (state.manualBalance() !== null) {
              <div class="balance-lines">
                <div class="balance-line">
                  <span class="line-label">
                    {{ ui.t('stat.real_balance') }}
                    @if (state.balanceDateLabel()) { ({{ ui.t('stat.entered_on') }} {{ state.balanceDateLabel() }}) }
                  </span>
                  <span class="line-value">{{ formatEur(state.manualBalance()!) }}</span>
                </div>

                @if (state.balanceAdjustment() !== 0) {
                  <div class="balance-line adjustment">
                    <span class="line-label">
                      🚫 {{ ui.t('stat.excluded_effect') }} ({{ state.excludedCount() }})
                    </span>
                    <span
                      class="line-value"
                      [class.positive]="state.balanceAdjustment() > 0"
                      [class.negative]="state.balanceAdjustment() < 0"
                    >{{ formatEur(state.balanceAdjustment(), true) }}</span>
                  </div>
                }

                <div class="balance-line">
                  <span class="line-label">{{ ui.t('stat.start_balance') }}</span>
                  <span class="line-value">{{ formatEur(state.startingBalance()) }}</span>
                </div>

                @if (state.hasCustomPeriod()) {
                  <div class="balance-line">
                    <span class="line-label">{{ ui.t('stat.end_balance') }}</span>
                    <span class="line-value">{{ formatEur(state.closingBalance()) }}</span>
                  </div>
                }
              </div>
            } @else {
              <div class="stat-change neutral">
                <span class="change-label">{{ ui.t('stat.csv_net') }}:</span>
                <span>{{ formatEur(state.currentBalance(), true) }}</span>
              </div>
            }
          } @else {
            <!-- Edit mode -->
            <div class="balance-edit">
              <input
                #balanceInput
                class="input balance-input"
                type="number"
                step="0.01"
                [placeholder]="ui.t('stat.balance_placeholder')"
                [(ngModel)]="balanceValue"
                (keydown.enter)="saveBalance()"
                (keydown.escape)="cancelEdit()"
              />
              <div class="balance-edit-hint">{{ ui.t('stat.balance_hint') }}</div>
              <div class="balance-edit-actions">
                <button class="btn btn--primary btn--sm" (click)="saveBalance()">
                  {{ ui.t('stat.save') }}
                </button>
                <button class="btn btn--ghost btn--sm" (click)="cancelEdit()">
                  {{ ui.t('stat.cancel') }}
                </button>
                @if (state.manualBalance() !== null) {
                  <button class="btn btn--danger btn--sm" (click)="clearBalance()">✕</button>
                }
              </div>
            </div>
          }
        </div>

        <!-- ── Entrate Totali ─────────────────────────────────────────────── -->
        <div class="stat-card card card--glow accent-green">
          <div class="stat-top">
            <span class="stat-icon">💚</span>
            <span class="stat-label">{{ ui.t('stat.total_income') }}</span>
          </div>
          <div class="stat-value">{{ formatEur(state.dashboardStats().totalIncome) }}</div>
          <!-- Subtext: reference month value + arrow vs previous month -->
          <div class="stat-change" [class.positive]="incomeChange() >= 0" [class.negative]="incomeChange() < 0">
            <span class="change-label">{{ state.referenceMonthLabel() }}:</span>
            <span>{{ formatEur(state.dashboardStats().currentMonthIncome) }}</span>
            @if (state.dashboardStats().previousMonthIncome !== 0) {
              <span class="change-pct">
                ({{ formatPct(incomeChange()) }})
              </span>
            }
          </div>
        </div>

        <!-- ── Uscite Totali ──────────────────────────────────────────────── -->
        <div class="stat-card card card--glow accent-red">
          <div class="stat-top">
            <span class="stat-icon">💸</span>
            <span class="stat-label">{{ ui.t('stat.total_expenses') }}</span>
          </div>
          <div class="stat-value">{{ formatEur(Math.abs(state.dashboardStats().totalExpenses)) }}</div>
          <div class="stat-change" [class.positive]="expenseChange() <= 0" [class.negative]="expenseChange() > 0">
            <span class="change-label">{{ state.referenceMonthLabel() }}:</span>
            <span>{{ formatEur(Math.abs(state.dashboardStats().currentMonthExpenses)) }}</span>
            @if (state.dashboardStats().previousMonthExpenses !== 0) {
              <span class="change-pct">
                ({{ formatPct(expenseChange()) }})
              </span>
            }
          </div>
        </div>

        <!-- ── Variazione nel periodo ─────────────────────────────────────── -->
        <div class="stat-card card card--glow" [class.accent-blue]="periodNet() >= 0" [class.accent-red]="periodNet() < 0">
          <div class="stat-top">
            <span class="stat-icon">{{ periodNet() >= 0 ? '📈' : '📉' }}</span>
            <span class="stat-label">{{ ui.t('stat.period_change') }}</span>
          </div>
          <div class="stat-value" [class.amount--positive]="periodNet() >= 0" [class.amount--negative]="periodNet() < 0">
            {{ formatEur(periodNet(), true) }}
          </div>
          <div class="stat-change neutral">
            <span class="change-label">{{ state.dashboardStats().transactionCount }} {{ ui.t('stat.transactions') }}</span>
            <span class="change-label">· {{ state.periodLabel() }}</span>
          </div>
        </div>

      </div>
    </section>
  `,
  styles: [`
    .dashboard-section { margin-bottom: 32px; }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;

      @media (max-width: 1200px) { grid-template-columns: repeat(2, 1fr); }
      @media (max-width: 600px)  { grid-template-columns: 1fr; }
    }

    .stat-card {
      position: relative;
      overflow: hidden;
      transition: transform var(--transition), box-shadow var(--transition);

      &:hover { transform: translateY(-2px); }

      /* Top accent bar */
      &::before {
        content: '';
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 3px;
        opacity: 0.8;
      }
      &.accent-purple::before { background: var(--accent); }
      &.accent-green::before  { background: var(--green); }
      &.accent-red::before    { background: var(--red); }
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

      &.clickable {
        cursor: pointer;
        transition: opacity var(--transition);
        &:hover { opacity: 0.7; }
      }
    }

    .not-set {
      font-size: 0.9rem;
      font-weight: 500;
      color: var(--text-muted);
    }

    .balance-lines {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin-top: 12px;
    }

    .balance-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      color: var(--text-muted);
    }

    .line-label { font-weight: 400; }
    .line-value { font-weight: 700; color: var(--text-secondary); font-variant-numeric: tabular-nums; }

    .balance-line.adjustment {
      padding-top: 4px;
      border-top: 1px dashed var(--border);
      margin-top: 2px;

      .line-label  { color: var(--text-secondary); }
      .line-value.positive { color: var(--green); }
      .line-value.negative { color: var(--red); }
    }

    .sim-badge {
      margin-left: auto;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent);
      background: var(--accent-glow);
      border: 1px solid var(--accent);
      border-radius: 100px;
      padding: 2px 7px;
    }

    .stat-change {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);

      .change-label { font-weight: 400; }
      .change-pct   { font-weight: 700; margin-left: 2px; }

      &.positive { color: var(--green); }
      &.negative { color: var(--red); }
      &.neutral  { color: var(--text-muted); }
    }

    /* Balance edit form */
    .balance-edit {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .balance-input { padding: 8px 12px; font-size: 15px; font-weight: 700; }

    .balance-edit-hint {
      font-size: 11px;
      color: var(--text-muted);
      line-height: 1.4;
    }

    .balance-edit-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    /* ── Mobile: card più compatte ──────────────────────────────────────── */
    @media (max-width: 600px) {
      .stat-card { padding: 16px; }
      .stat-top { margin-bottom: 10px; }
      .stat-icon { width: 30px; height: 30px; font-size: 1.05rem; }
      .stat-value { font-size: 1.45rem; margin-bottom: 8px; }
      .balance-lines { margin-top: 8px; }
    }
  `],
})
export class DashboardComponent {
  state = inject(AppStateService);
  ui    = inject(UiService);

  readonly formatEur  = formatEur;
  readonly Math       = Math;

  editingBalance = signal(false);
  balanceValue   = '';

  periodNet = () => this.state.dashboardStats().netSavings;

  incomeChange = () => {
    const s = this.state.dashboardStats();
    if (!s.previousMonthIncome) return 0;
    return ((s.currentMonthIncome - s.previousMonthIncome) / s.previousMonthIncome) * 100;
  };

  expenseChange = () => {
    const s = this.state.dashboardStats();
    const cur  = Math.abs(s.currentMonthExpenses);
    const prev = Math.abs(s.previousMonthExpenses);
    if (!prev) return 0;
    return ((cur - prev) / prev) * 100;
  };

  formatPct(v: number): string {
    return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
  }

  startEdit(): void {
    const cur = this.state.manualBalance();
    this.balanceValue  = cur !== null ? String(cur) : '';
    this.editingBalance.set(true);
  }

  saveBalance(): void {
    const val = parseFloat(String(this.balanceValue).replace(',', '.'));
    this.state.setManualBalance(isNaN(val) ? null : val);
    this.editingBalance.set(false);
  }

  cancelEdit(): void {
    this.editingBalance.set(false);
  }

  clearBalance(): void {
    this.state.setManualBalance(null);
    this.editingBalance.set(false);
  }
}
