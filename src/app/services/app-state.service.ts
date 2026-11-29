import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CategoryStat,
  DashboardStats,
  FilterState,
  Insight,
  MonthlyData,
  Transaction,
  defaultFilters,
} from '../models/transaction.model';
import { getCategoryColor } from './categorization.service';
import { UiService } from './ui.service';

const STORAGE_KEY         = 'financeiq_transactions';
const MANUAL_BALANCE_KEY  = 'financeiq_manual_balance';

/** Format a number as "€ 1.234,56" (always Italian locale for EUR) */
export function formatEur(value: number, showSign = false): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = showSign ? (value >= 0 ? '+' : '-') : value < 0 ? '-' : '';
  return `${sign}€ ${formatted}`;
}

/** YYYY-MM → short month label in the current UI language */
function monthLabel(key: string, lang: string): string {
  const [year, month] = key.split('-').map(Number);
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  return new Date(year, month - 1, 1).toLocaleDateString(locale, {
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Central reactive state service.
 * Uses Angular signals so every consumer auto-updates.
 * Insights are fully i18n-aware via UiService.
 */
@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly ui = inject(UiService);

  // ── Private writable signals ─────────────────────────────────────────────

  private readonly _transactions   = signal<Transaction[]>([]);
  private readonly _filters        = signal<FilterState>(defaultFilters());
  /** Actual account balance entered manually by the user (null = not set) */
  private readonly _manualBalance  = signal<number | null>(null);

  // ── Public readonly signals ──────────────────────────────────────────────

  readonly transactions  = this._transactions.asReadonly();
  readonly filters       = this._filters.asReadonly();
  readonly manualBalance = this._manualBalance.asReadonly();

  /** All unique categories in loaded transactions */
  readonly allCategories = computed<string[]>(() =>
    [...new Set(this._transactions().map((t) => t.category))].sort()
  );

  /** Transactions after applying current filters */
  readonly filteredTransactions = computed<Transaction[]>(() =>
    this.applyFilters(this._transactions(), this._filters())
  );

  // ── Chart data ────────────────────────────────────────────────────────────

  /** Monthly aggregates across ALL transactions. Recomputes when lang changes (for labels). */
  readonly monthlyStats = computed<MonthlyData[]>(() => {
    const txns = this._transactions();
    const lang  = this.ui.lang(); // reactive to language changes (labels)
    const map   = new Map<string, { income: number; expenses: number }>();

    txns.forEach((t) => {
      const key = `${t.date.getFullYear()}-${String(t.date.getMonth() + 1).padStart(2, '0')}`;
      const cur = map.get(key) ?? { income: 0, expenses: 0 };
      if (t.amount > 0) cur.income   += t.amount;
      else              cur.expenses += t.amount;
      map.set(key, cur);
    });

    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, d]) => ({
        month:    key,
        label:    monthLabel(key, lang),
        income:   d.income,
        expenses: d.expenses,
        net:      d.income + d.expenses,
      }));
  });

  /** Running cumulative balance over time.
   *  If a manual balance is set, the series is anchored so the last point
   *  equals manualBalance (i.e. starting offset = manualBalance − Σ transactions).
   */
  readonly cumulativeBalance = computed<{ date: string; balance: number }[]>(() => {
    const txns      = [...this._transactions()].sort((a, b) => a.date.getTime() - b.date.getTime());
    const manualBal = this._manualBalance();

    // Calculate where the chart must START so it ends exactly at the manual balance
    const totalNet   = txns.reduce((s, t) => s + t.amount, 0);
    const startingBal = manualBal !== null ? manualBal - totalNet : 0;

    let bal = startingBal;
    return txns.map((t) => {
      bal += t.amount;
      return { date: t.date.toISOString().split('T')[0], balance: bal };
    });
  });

  /** Expense breakdown by category for filtered transactions */
  readonly categoryStats = computed<CategoryStat[]>(() => {
    const map = new Map<string, number>();
    this.filteredTransactions()
      .filter((t) => t.amount < 0)
      .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + Math.abs(t.amount)));

    const total = [...map.values()].reduce((s, v) => s + v, 0);
    return [...map.entries()]
      .sort(([, a], [, b]) => b - a)
      .map(([category, amount]) => ({
        category,
        amount,
        pct:   total ? (amount / total) * 100 : 0,
        color: getCategoryColor(category),
      }));
  });

  // ── Dashboard stats ───────────────────────────────────────────────────────

  readonly dashboardStats = computed<DashboardStats>(() => {
    const txns = this._transactions();
    const now  = new Date();
    const cy   = now.getFullYear(), cm = now.getMonth();
    const py   = cm === 0 ? cy - 1 : cy, pm = cm === 0 ? 11 : cm - 1;

    const cur  = txns.filter((t) => t.date.getFullYear() === cy && t.date.getMonth() === cm);
    const prev = txns.filter((t) => t.date.getFullYear() === py && t.date.getMonth() === pm);

    const sumIn  = (arr: Transaction[]) => arr.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const sumOut = (arr: Transaction[]) => arr.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);

    const totalIn  = sumIn(txns);
    const totalOut = sumOut(txns);

    return {
      totalBalance:          totalIn + totalOut, // net from CSV (not the real balance)
      totalIncome:           totalIn,
      totalExpenses:         totalOut,
      netSavings:            totalIn + totalOut,
      currentMonthIncome:    sumIn(cur),
      currentMonthExpenses:  sumOut(cur),
      previousMonthIncome:   sumIn(prev),
      previousMonthExpenses: sumOut(prev),
      transactionCount:      txns.length,
    };
  });

  // ── Insights (i18n-aware) ─────────────────────────────────────────────────

  readonly insights = computed<Insight[]>(() => {
    const txns  = this._transactions();
    const stats = this.dashboardStats();
    if (!txns.length) return [];

    // Access lang signal so insights recompute on language change
    const t = (k: string) => this.ui.t(k);

    const insights: Insight[] = [];

    // 1. Monthly spending change
    const curEx  = Math.abs(stats.currentMonthExpenses);
    const prevEx = Math.abs(stats.previousMonthExpenses);
    if (prevEx > 0) {
      const pct = ((curEx - prevEx) / prevEx) * 100;
      insights.push({
        icon:    pct <= 0 ? '📉' : '📈',
        label:   t('insight.monthly_change'),
        value:   `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
        subtext: `${t('insight.vs_last_month')} (${formatEur(prevEx)})`,
        trend:   pct <= 0 ? 'up' : 'down',
      });
    }

    // 2. Most expensive category
    const cats = this.categoryStats();
    if (cats.length > 0) {
      const top = cats[0];
      insights.push({
        icon:    '🏆',
        label:   t('insight.top_category'),
        value:   top.category,
        subtext: `${formatEur(top.amount)} · ${top.pct.toFixed(1)}% ${t('insight.pct_expenses')}`,
        trend:   'neutral',
      });
    }

    // 3. Average daily spending this month
    const days    = new Date().getDate();
    const avgDaily = days > 0 ? Math.abs(stats.currentMonthExpenses) / days : 0;
    insights.push({
      icon:    '📅',
      label:   t('insight.avg_daily'),
      value:   formatEur(avgDaily),
      subtext: `${days} ${t('insight.days_this_month')}`,
      trend:   'neutral',
    });

    // 4. Highest single-day spending
    const byDay = new Map<string, number>();
    txns.filter(t2 => t2.amount < 0).forEach((t2) => {
      const key = t2.date.toISOString().split('T')[0];
      byDay.set(key, (byDay.get(key) ?? 0) + Math.abs(t2.amount));
    });
    if (byDay.size > 0) {
      const [topDay, topAmt] = [...byDay.entries()].sort(([, a], [, b]) => b - a)[0];
      const locale  = this.ui.lang() === 'it' ? 'it-IT' : 'en-GB';
      const dayLabel = new Date(topDay + 'T12:00:00').toLocaleDateString(locale, {
        day: 'numeric', month: 'long', year: 'numeric',
      });
      insights.push({
        icon:    '💸',
        label:   t('insight.top_day'),
        value:   formatEur(topAmt),
        subtext: dayLabel,
        trend:   'down',
      });
    }

    // 5. Savings rate (all loaded data)
    const totalIn  = stats.totalIncome;
    const totalOut = Math.abs(stats.totalExpenses);
    if (totalIn > 0) {
      const rate = ((totalIn - totalOut) / totalIn) * 100;
      insights.push({
        icon:    rate >= 0 ? '💰' : '⚠️',
        label:   t('insight.savings_rate'),
        value:   `${rate.toFixed(1)}%`,
        subtext: t('insight.income_vs_all'),
        trend:   rate >= 20 ? 'up' : rate >= 0 ? 'neutral' : 'down',
      });
    }

    return insights;
  });

  // ── Mutations ─────────────────────────────────────────────────────────────

  loadTransactions(transactions: Transaction[]): void {
    this._transactions.set(transactions);
    this._filters.set(defaultFilters());
    this.persist();
  }

  mergeTransactions(transactions: Transaction[]): void {
    const existing = new Map(this._transactions().map((t) => [t.id, t]));
    transactions.forEach((t) => existing.set(t.id, t));
    this._transactions.set(
      [...existing.values()].sort((a, b) => a.date.getTime() - b.date.getTime())
    );
    this.persist();
  }

  updateFilter(partial: Partial<FilterState>): void {
    this._filters.update((f) => ({ ...f, ...partial }));
  }

  resetFilters(): void {
    this._filters.set(defaultFilters());
  }

  updateTransactionCategory(id: string, category: string): void {
    this._transactions.update((txns) =>
      txns.map((t) => (t.id === id ? { ...t, category } : t))
    );
    this.persist();
  }

  /** Set the manually-entered current balance */
  setManualBalance(value: number | null): void {
    this._manualBalance.set(value);
    if (value !== null) {
      localStorage.setItem(MANUAL_BALANCE_KEY, String(value));
    } else {
      localStorage.removeItem(MANUAL_BALANCE_KEY);
    }
  }

  clearAll(): void {
    this._transactions.set([]);
    this._filters.set(defaultFilters());
    localStorage.removeItem(STORAGE_KEY);
  }

  exportJson(): void {
    const data = this._transactions().map((t) => ({
      ...t, date: t.date.toISOString().split('T')[0],
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {
      href: url,
      download: `transazioni_${new Date().toISOString().split('T')[0]}.json`,
    }).click();
    URL.revokeObjectURL(url);
  }

  hydrateFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: Transaction[] = JSON.parse(raw).map(
          (t: Transaction & { date: string }) => ({ ...t, date: new Date(t.date) })
        );
        this._transactions.set(parsed);
      }
      const bal = localStorage.getItem(MANUAL_BALANCE_KEY);
      if (bal !== null) this._manualBalance.set(parseFloat(bal));
    } catch { /* ignore corrupt storage */ }
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private persist(): void {
    const data = this._transactions().map((t) => ({ ...t, date: t.date.toISOString() }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  private applyFilters(txns: Transaction[], f: FilterState): Transaction[] {
    return txns.filter((t) => {
      if (f.dateFrom && t.date < new Date(f.dateFrom)) return false;
      if (f.dateTo) {
        const to = new Date(f.dateTo); to.setHours(23, 59, 59, 999);
        if (t.date > to) return false;
      }
      if (f.categories.length && !f.categories.includes(t.category)) return false;
      if (f.searchText) {
        const q = f.searchText.toLowerCase();
        if (!t.description.toLowerCase().includes(q) &&
            !t.details.toLowerCase().includes(q) &&
            !t.category.toLowerCase().includes(q)) return false;
      }
      if (f.amountMin !== null && Math.abs(t.amount) < f.amountMin) return false;
      if (f.amountMax !== null && Math.abs(t.amount) > f.amountMax) return false;
      if (f.onlyExpenses && t.amount >= 0) return false;
      if (f.onlyIncome   && t.amount <= 0) return false;
      return true;
    });
  }
}
