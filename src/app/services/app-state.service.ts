import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CategoryStat,
  DashboardStats,
  FilterState,
  Insight,
  MonthlyData,
  PeriodPreset,
  PeriodState,
  Transaction,
  defaultFilters,
  defaultPeriod,
} from '../models/transaction.model';
import { getCategoryColor } from './categorization.service';
import { toStatementCsv, transactionHash } from './statement-mapper';
import {
  RecurringItem,
  RecurringSummary,
  detectRecurring,
  summarizeRecurring,
} from './recurring-analyzer';
import { UiService } from './ui.service';
import {
  dayLabel,
  daysBetween,
  monthKey,
  monthLabel,
  parseLocalDate,
  rangeLabel,
  shortDateLabel,
  startOfDay,
  toLocalISODate,
} from '../utils/date.utils';

const STORAGE_KEY        = 'financeiq_transactions';
const MANUAL_BALANCE_KEY = 'financeiq_manual_balance';
const BALANCE_DATE_KEY   = 'financeiq_balance_date';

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

/**
 * Central reactive state service.
 *
 * Dataset layering (each layer feeds the next one):
 *   1. `transactions`          – everything stored (including excluded rows)
 *   2. `activeTransactions`    – everything that is *not* excluded → balance anchoring
 *   3. `periodTransactions`    – transactions inside the global period
 *   4. `analyticsTransactions` – period ∩ not-excluded → dashboard / charts / insights
 *   5. `filteredTransactions`  – period + table filters (excluded hidden if requested)
 *
 * `manualBalance` is the real balance entered by the user. The whole balance
 * curve is shifted so that it ends exactly on that value:
 *   startingBalance = manualBalance − net(activeTransactions)
 */
@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly ui = inject(UiService);

  // ── Private writable signals ─────────────────────────────────────────────

  private readonly _transactions  = signal<Transaction[]>([]);
  private readonly _filters       = signal<FilterState>(defaultFilters());
  private readonly _period        = signal<PeriodState>(defaultPeriod());
  /** Actual account balance entered manually by the user (null = not set) */
  private readonly _manualBalance = signal<number | null>(null);
  /** Day the manual balance refers to (ISO date). New rows after it move the end. */
  private readonly _balanceDate   = signal<string | null>(null);

  // ── Public readonly signals ──────────────────────────────────────────────

  readonly transactions  = this._transactions.asReadonly();
  readonly filters       = this._filters.asReadonly();
  readonly period        = this._period.asReadonly();
  readonly manualBalance = this._manualBalance.asReadonly();
  readonly balanceDate   = this._balanceDate.asReadonly();

  /** Label of the day the manual balance refers to, e.g. "23 giu 2026" */
  readonly balanceDateLabel = computed(() => {
    const iso = this._balanceDate();
    const d = parseLocalDate(iso);
    return d ? shortDateLabel(d, this.ui.lang()) : '';
  });

  // ── Datasets ─────────────────────────────────────────────────────────────

  /** Number of transactions temporarily excluded from every report */
  readonly excludedCount = computed(
    () => this._transactions().filter((t) => t.excluded).length
  );

  /** All transactions that count, independently of the selected period */
  readonly activeTransactions = computed(
    () => this._transactions().filter((t) => !t.excluded)
  );

  /** First and last day covered by the loaded data */
  readonly dateRange = computed<{ from: Date | null; to: Date | null }>(() => {
    const txns = this._transactions();
    if (!txns.length) return { from: null, to: null };

    let min = txns[0].date;
    let max = txns[0].date;
    for (const t of txns) {
      if (t.date < min) min = t.date;
      if (t.date > max) max = t.date;
    }
    return { from: startOfDay(min), to: startOfDay(max) };
  });

  /** Latest transaction day, capped to today (anchor for the quick periods) */
  readonly anchorDate = computed<Date>(() => {
    const today = startOfDay(new Date());
    const end   = this.dateRange().to;
    if (!end) return today;
    return end.getTime() > today.getTime() ? today : end;
  });

  /** Reference day used for "this month" / "last month" comparisons */
  readonly referenceDate = computed<Date>(() => {
    const end = parseLocalDate(this._period().to);
    return end ?? this.anchorDate();
  });

  /** YYYY-MM of the reference month */
  readonly referenceMonth = computed(() => monthKey(this.referenceDate()));

  /** Human label of the reference month, e.g. "giu 2026" */
  readonly referenceMonthLabel = computed(() =>
    monthLabel(this.referenceMonth(), this.ui.lang())
  );

  /** Transactions inside the global period (excluded rows included) */
  readonly periodTransactions = computed<Transaction[]>(() => {
    const { from, to } = this._period();
    const fromDate = parseLocalDate(from);
    const toDate   = parseLocalDate(to);

    if (!fromDate && !toDate) return this._transactions();

    return this._transactions().filter((t) => {
      const day = startOfDay(t.date);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  });

  /** Dataset used by every chart / statistic: in period AND not excluded */
  readonly analyticsTransactions = computed<Transaction[]>(() =>
    this.periodTransactions().filter((t) => !t.excluded)
  );

  /** All unique categories in loaded transactions */
  readonly allCategories = computed<string[]>(() =>
    [...new Set(this._transactions().map((t) => t.category))].sort()
  );

  /** Transactions after applying the global period + the table filters */
  readonly filteredTransactions = computed<Transaction[]>(() => {
    const filters = this._filters();
    const rows = this.applyFilters(this.periodTransactions(), filters);
    return filters.showExcluded ? rows : rows.filter((t) => !t.excluded);
  });

  /** Effective period label (falls back to the loaded data range) */
  readonly periodLabel = computed(() => {
    const p = this._period();
    const range = this.dateRange();
    const from = parseLocalDate(p.from) ?? range.from;
    const to   = parseLocalDate(p.to) ?? range.to;
    return rangeLabel(from, to, this.ui.lang());
  });

  /** true when the user narrowed the period */
  readonly hasCustomPeriod = computed(() => {
    const p = this._period();
    return !!(p.from || p.to);
  });

  /** Number of calendar days covered by the visible period */
  readonly periodDays = computed<number>(() => {
    const p = this._period();
    const from = parseLocalDate(p.from);
    const to   = parseLocalDate(p.to);
    if (from && to) return Math.max(1, daysBetween(from, to) + 1);

    const range = this.dateRange();
    if (range.from && range.to) return Math.max(1, daysBetween(range.from, range.to) + 1);
    return 1;
  });

  /** Divisor for the "average daily spending" insight */
  /** Divisor for the "average daily spending" insight (days in the visible period) */
  readonly avgDailyDivisor = computed<number>(() => this.periodDays());

  // ── Balances (manual balance anchoring) ──────────────────────────────────

  /** Net movement of all active (non-excluded) transactions */
  readonly totalNet = computed<number>(() =>
    this.activeTransactions().reduce((sum, t) => sum + t.amount, 0)
  );

  /** Net movement of every loaded transaction (excluded included) */
  readonly allTransactionsNet = computed<number>(() =>
    this._transactions().reduce((sum, t) => sum + t.amount, 0)
  );

  /**
   * Balance implied at the very beginning of the loaded history.
   *
   * The manual balance is the *real* balance on `balanceDate`; everything
   * before that day is derived backwards.
   *
   * IMPORTANT: this uses ALL transactions (excluded ones included), because
   * the starting balance is a fact. Excluding a transaction therefore moves
   * the *end* of the curve (see `currentBalance`), never the anchor — toggling
   * the checkbox is a temporary "what if" and gives back the original values
   * as soon as the transaction is re-included.
   *
   * 0 when no manual balance is set (all balance values are then relative).
   */
  readonly startingBalance = computed<number>(() => {
    const manual = this._manualBalance();
    if (manual === null) return 0;

    const anchor = this._balanceDate();
    const net = anchor
      ? this._transactions()
          .filter((t) => toLocalISODate(t.date) <= anchor)
          .reduce((sum, t) => sum + t.amount, 0)
      : this.allTransactionsNet();

    return manual - net;
  });

  /**
   * Balance at the end of the loaded data ("now").
   * Follows the exclusions: excluding an expense raises it, excluding an
   * income lowers it. With no exclusions it equals the manual balance.
   */
  readonly currentBalance = computed<number>(() =>
    this.startingBalance() + this.totalNet()
  );

  /**
   * How far the simulated balance moved from the real balance entered by the
   * user (0 when nothing is excluded).
   */
  readonly balanceAdjustment = computed<number>(() => {
    const manual = this._manualBalance();
    return manual === null ? 0 : this.currentBalance() - manual;
  });

  /** Balance at the end of the selected period */
  readonly closingBalance = computed<number>(() => {
    const isoTo = this._period().to;
    const net = isoTo
      ? this.activeTransactions()
          .filter((t) => toLocalISODate(t.date) <= isoTo)
          .reduce((sum, t) => sum + t.amount, 0)
      : this.totalNet();

    return this.startingBalance() + net;
  });

  // ── Chart data ────────────────────────────────────────────────────────────

  /** Daily buckets are used for short periods, monthly ones otherwise */
  readonly bucket = computed<'day' | 'month'>(() => {
    const p = this._period();
    const from = parseLocalDate(p.from);
    const to   = parseLocalDate(p.to);
    if (from && to && daysBetween(from, to) <= 45) return 'day';

    if (!from && !to) {
      const range = this.dateRange();
      if (range.from && range.to && daysBetween(range.from, range.to) <= 45) return 'day';
    }
    return 'month';
  });

  /**
   * Income / expenses aggregated per bucket (month or day) across the
   * analytics dataset. Empty buckets inside the range are filled with 0 so
   * the charts never "skip" a month.
   */
  readonly monthlyStats = computed<MonthlyData[]>(() => {
    const lang   = this.ui.lang();          // reactive: labels follow the language
    const bucket = this.bucket();
    const map    = new Map<string, { income: number; expenses: number }>();

    for (const t of this.analyticsTransactions()) {
      const key = bucket === 'month' ? monthKey(t.date) : toLocalISODate(t.date);
      const cur = map.get(key) ?? { income: 0, expenses: 0 };
      if (t.amount > 0) cur.income += t.amount;
      else              cur.expenses += t.amount;
      map.set(key, cur);
    }

    if (map.size === 0) return [];

    const keys = this.fillBuckets([...map.keys()].sort(), bucket);
    return keys.map((key) => {
      const d = map.get(key) ?? { income: 0, expenses: 0 };
      return {
        month:    key,
        label:    bucket === 'month' ? monthLabel(key, lang) : dayLabel(key, lang),
        income:   d.income,
        expenses: d.expenses,
        net:      d.income + d.expenses,
      };
    });
  });

  /**
   * Running cumulative balance, aggregated per day (one point per day instead
   * of one per transaction, so thousands of rows stay readable).
   * When a manual balance is set the curve is anchored to it.
   */
  readonly cumulativeBalance = computed<{ date: string; balance: number }[]>(() => {
    const txns = [...this.activeTransactions()].sort(
      (a, b) => a.date.getTime() - b.date.getTime()
    );

    const daily = new Map<string, number>();
    for (const t of txns) {
      const key = toLocalISODate(t.date);
      daily.set(key, (daily.get(key) ?? 0) + t.amount);
    }

    const starting = this.startingBalance();
    let balance = starting;
    const full: { date: string; balance: number }[] = [];

    for (const key of [...daily.keys()].sort()) {
      balance += daily.get(key) ?? 0;
      full.push({ date: key, balance });
    }

    const { from, to } = this._period();
    if (!from && !to) return full;

    const visible = full.filter(
      (p) => (!from || p.date >= from) && (!to || p.date <= to)
    );

    // Add the balance held right before the period, so the line starts
    // from a meaningful value instead of the first transaction of the range.
    if (from) {
      const before = full.filter((p) => p.date < from);
      const baseline = before.length ? before[before.length - 1].balance : starting;
      return [{ date: from, balance: baseline }, ...visible];
    }
    return visible;
  });

  /** Expense breakdown by category for the analytics dataset */
  readonly categoryStats = computed<CategoryStat[]>(() => {
    const map = new Map<string, number>();
    this.analyticsTransactions()
      .filter((t) => t.amount < 0)
      .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + Math.abs(t.amount)));

    const total = [...map.values()].reduce((sum, v) => sum + v, 0);
    return [...map.entries()]
      .sort(([, a], [, b]) => b - a)
      .map(([category, amount]) => ({
        category,
        amount,
        pct:   total ? (amount / total) * 100 : 0,
        color: getCategoryColor(category),
      }));
  });

  // ── Recurring monthly expenses ────────────────────────────────────────────

  /**
   * Monthly recurring EXPENSES (subscriptions, bills, rent…) across ALL
   * non-excluded transactions: recurrence can only be detected on the full
   * history, so the global period filter does not apply here.
   */
  readonly recurringItems = computed<RecurringItem[]>(() =>
    detectRecurring(this.activeTransactions())
  );

  readonly recurringSummary = computed<RecurringSummary>(() =>
    summarizeRecurring(this.recurringItems())
  );

  // ── Dashboard stats ───────────────────────────────────────────────────────

  readonly dashboardStats = computed<DashboardStats>(() => {
    const txns = this.analyticsTransactions();
    const ref  = this.referenceDate();
    const cy   = ref.getFullYear();
    const cm   = ref.getMonth();
    const prev = new Date(cy, cm - 1, 1);
    const py   = prev.getFullYear();
    const pm   = prev.getMonth();

    const inMonth = (year: number, month: number) =>
      txns.filter((t) => t.date.getFullYear() === year && t.date.getMonth() === month);

    const cur  = inMonth(cy, cm);
    const prevMonth = inMonth(py, pm);

    const sumIn  = (arr: Transaction[]) =>
      arr.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const sumOut = (arr: Transaction[]) =>
      arr.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);

    const totalIn  = sumIn(txns);
    const totalOut = sumOut(txns);

    return {
      totalBalance:          this.currentBalance(),
      totalIncome:           totalIn,
      totalExpenses:         totalOut,
      netSavings:            totalIn + totalOut,
      currentMonthIncome:    sumIn(cur),
      currentMonthExpenses:  sumOut(cur),
      previousMonthIncome:   sumIn(prevMonth),
      previousMonthExpenses: sumOut(prevMonth),
      referenceMonth:        this.referenceMonth(),
      transactionCount:      txns.length,
    };
  });

  // ── Insights (i18n-aware) ─────────────────────────────────────────────────

  readonly insights = computed<Insight[]>(() => {
    const txns  = this.analyticsTransactions();
    const stats = this.dashboardStats();
    if (!txns.length) return [];

    // Access lang signal so insights recompute on language change
    const t = (k: string) => this.ui.t(k);

    const insights: Insight[] = [];

    // 1. Monthly spending change (reference month vs the one before)
    const curEx  = Math.abs(stats.currentMonthExpenses);
    const prevEx = Math.abs(stats.previousMonthExpenses);
    if (prevEx > 0) {
      const pct = ((curEx - prevEx) / prevEx) * 100;
      insights.push({
        icon:    pct <= 0 ? '📉' : '📈',
        label:   t('insight.monthly_change'),
        value:   `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
        subtext: `${this.referenceMonthLabel()} · ${t('insight.vs_last_month')} (${formatEur(prevEx)})`,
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

    // 3. Average daily spending over the visible period
    const divisor  = this.avgDailyDivisor();
    const totalOut = Math.abs(stats.totalExpenses);
    insights.push({
      icon:    '📅',
      label:   t('insight.avg_daily'),
      value:   formatEur(divisor > 0 ? totalOut / divisor : 0),
      subtext: `${divisor} ${t('insight.days_in_period')}`,
      trend:   'neutral',
    });

    // 4. Highest single-day spending
    const byDay = new Map<string, number>();
    txns.filter((t) => t.amount < 0).forEach((t) => {
      const key = toLocalISODate(t.date);
      byDay.set(key, (byDay.get(key) ?? 0) + Math.abs(t.amount));
    });
    if (byDay.size > 0) {
      const [topDay, topAmt] = [...byDay.entries()].sort(([, a], [, b]) => b - a)[0];
      const dayDate = parseLocalDate(topDay);
      const locale  = this.ui.lang() === 'it' ? 'it-IT' : 'en-GB';
      const label   = dayDate
        ? dayDate.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
        : topDay;
      insights.push({
        icon:    '💸',
        label:   t('insight.top_day'),
        value:   formatEur(topAmt),
        subtext: label,
        trend:   'down',
      });
    }

    // 5. Savings rate over the visible period
    const totalIn = stats.totalIncome;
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

  /** Replace the whole dataset (first import) */
  loadTransactions(transactions: Transaction[]): void {
    const { rows } = this.canonicalize(transactions);
    this._transactions.set(rows);
    this._filters.set(defaultFilters());
    this._period.set(defaultPeriod());
    this.persist();
  }

  /**
   * Add a new file to the current dataset without touching the existing rows.
   * A row whose content already exists (same day + amount + operation +
   * details) is skipped, so importing two overlapping exports never
   * double-counts anything — regardless of file format or of the app version
   * that stored the data. Existing rows keep their category override and
   * their excluded state.
   */
  mergeTransactions(incoming: Transaction[]): { added: number; duplicates: number } {
    const existing = new Map(this._transactions().map((t) => [t.id, t]));
    let added = 0;
    let duplicates = 0;

    for (const t of this.canonicalize(incoming).rows) {
      if (existing.has(t.id)) {
        duplicates++;
        continue;
      }
      existing.set(t.id, t);
      added++;
    }

    if (added > 0) {
      this._transactions.set(this.sortTxns([...existing.values()]));
      this.persist();
    }

    return { added, duplicates };
  }

  /**
   * Rebuild every id from the transaction content and collapse duplicates.
   * It also repairs data saved by older versions of the app (which used a
   * different id format) — those rows used to be re-added as "new".
   * Returns the number of duplicates removed.
   */
  removeDuplicates(): number {
    const { rows, removed } = this.canonicalize(this._transactions());
    if (removed > 0) {
      this._transactions.set(rows);
      this.persist();
    }
    return removed;
  }

  updateFilter(partial: Partial<FilterState>): void {
    this._filters.update((f) => ({ ...f, ...partial }));
  }

  /** Reset the table filters (the "show excluded" toggle is preserved) */
  resetFilters(): void {
    this._filters.update((f) => ({ ...defaultFilters(), showExcluded: f.showExcluded }));
  }

  // ── Global period ─────────────────────────────────────────────────────────

  /**
   * Apply a quick preset. Presets are anchored to the last loaded transaction
   * (or to today when the data is more recent), NOT to the current period,
   * otherwise clicking preset after preset would drift backwards.
   */
  setPeriodPreset(preset: PeriodPreset): void {
    if (preset === 'all') {
      this.resetPeriod();
      return;
    }
    if (preset === 'custom') return;

    const ref = this.anchorDate();
    const y = ref.getFullYear();
    const m = ref.getMonth();

    let from: Date;
    let to: Date;

    switch (preset) {
      case 'thisMonth':
        from = new Date(y, m, 1);
        to   = new Date(y, m + 1, 0);
        break;
      case 'lastMonth':
        from = new Date(y, m - 1, 1);
        to   = new Date(y, m, 0);
        break;
      case 'last3':
        from = new Date(y, m - 2, 1);
        to   = new Date(y, m + 1, 0);
        break;
      case 'last6':
        from = new Date(y, m - 5, 1);
        to   = new Date(y, m + 1, 0);
        break;
      case 'thisYear':
        from = new Date(y, 0, 1);
        to   = new Date(y, 11, 31);
        break;
      default:
        return;
    }

    this._period.set({ from: toLocalISODate(from), to: toLocalISODate(to), preset });
  }

  /** Manual custom range (ISO strings or null) */
  setPeriodRange(from: string | null, to: string | null): void {
    const f = from || null;
    const t = to || null;
    this._period.set({ from: f, to: t, preset: f || t ? 'custom' : 'all' });
  }

  resetPeriod(): void {
    this._period.set(defaultPeriod());
  }

  // ── Transaction edits ─────────────────────────────────────────────────────

  updateTransactionCategory(id: string, category: string): void {
    this._transactions.update((txns) =>
      txns.map((t) => (t.id === id ? { ...t, category } : t))
    );
    this.persist();
  }

  /** Exclude / include a transaction from every chart and report */
  toggleExcluded(id: string): void {
    this._transactions.update((txns) =>
      txns.map((t) => (t.id === id ? { ...t, excluded: !t.excluded } : t))
    );
    this.persist();
  }

  /** Include or exclude a list of transactions at once */
  setExcluded(ids: string[], excluded: boolean): void {
    if (!ids.length) return;
    const set = new Set(ids);
    this._transactions.update((txns) =>
      txns.map((t) => (set.has(t.id) ? { ...t, excluded } : t))
    );
    this.persist();
  }

  /** Re-include every excluded transaction */
  includeAll(): void {
    if (this.excludedCount() === 0) return;
    this._transactions.update((txns) => txns.map((t) => ({ ...t, excluded: false })));
    this.persist();
  }

  /**
   * Set the manually-entered balance.
   * The anchor day defaults to the latest loaded transaction (capped to today).
   */
  setManualBalance(value: number | null, date?: string | null): void {
    this._manualBalance.set(value);

    if (value !== null) {
      const anchor = date ?? toLocalISODate(this.anchorDate());
      this._balanceDate.set(anchor);
      localStorage.setItem(MANUAL_BALANCE_KEY, String(value));
      localStorage.setItem(BALANCE_DATE_KEY, anchor);
    } else {
      this._balanceDate.set(null);
      localStorage.removeItem(MANUAL_BALANCE_KEY);
      localStorage.removeItem(BALANCE_DATE_KEY);
    }
  }

  clearAll(): void {
    this._transactions.set([]);
    this._filters.set(defaultFilters());
    this._period.set(defaultPeriod());
    this.setManualBalance(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  exportJson(): void {
    const data = this._transactions().map((t) => ({
      ...t,
      date: toLocalISODate(t.date),
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {
      href: url,
      download: `transazioni_${toLocalISODate(new Date())}.json`,
    }).click();
    // Revoke later: revoking synchronously can cancel the download in some browsers
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /**
   * Export every transaction as CSV.
   * The file can be imported again by this app and restores the full dataset
   * (categories, original categories and the excluded flag included).
   */
  exportCsv(): void {
    const csv = toStatementCsv(this._transactions());
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {
      href: url,
      download: `transazioni_${toLocalISODate(new Date())}.csv`,
    }).click();
    // Revoke later: revoking synchronously can cancel the download in some browsers
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  hydrateFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: Transaction[] = JSON.parse(raw).map(
          (t: Transaction & { date: string }) => ({
            ...t,
            date: new Date(t.date),
            excluded: t.excluded === true,
            occurrence: 0,
          })
        );

        // Rebuild the ids from the content: fixes data saved by older versions
        // of the app and removes any duplicate that slipped in.
        const { rows } = this.canonicalize(parsed);
        this._transactions.set(rows);
        this.persist();
      }
      const bal = localStorage.getItem(MANUAL_BALANCE_KEY);
      if (bal !== null) {
        const value = parseFloat(bal);
        if (!isNaN(value)) {
          this._manualBalance.set(value);

          // Anchor day: stored value, or the last loaded day for old saves
          const savedDate = localStorage.getItem(BALANCE_DATE_KEY);
          const lastDay = this.dateRange().to;
          this._balanceDate.set(savedDate ?? (lastDay ? toLocalISODate(lastDay) : null));
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  /**
   * Recompute every id from the transaction content and collapse duplicates.
   * User customisations (manual category, "excluded" flag) survive the merge.
   */
  private canonicalize(rows: Transaction[]): { rows: Transaction[]; removed: number } {
    const byId = new Map<string, Transaction>();
    let removed = 0;

    for (const row of rows) {
      const id = transactionHash(row.date, row.description, row.details, row.amount);
      const existing = byId.get(id);

      if (!existing) {
        byId.set(id, { ...row, id, occurrence: 0 });
        continue;
      }

      removed++;

      // Keep what the user did on either copy
      if (row.excluded) existing.excluded = true;
      if (row.category !== row.originalCategory && existing.category === existing.originalCategory) {
        existing.category = row.category;
      }
    }

    return { rows: this.sortTxns([...byId.values()]), removed };
  }

  private sortTxns(txns: Transaction[]): Transaction[] {
    return [...txns].sort(
      (a, b) => a.date.getTime() - b.date.getTime() || a.occurrence - b.occurrence
    );
  }

  /** Fill the gaps between the first and the last bucket with empty keys */
  private fillBuckets(keys: string[], bucket: 'day' | 'month'): string[] {
    if (keys.length < 2) return keys;

    const out: string[] = [];

    if (bucket === 'month') {
      const [sy, sm] = keys[0].split('-').map(Number);
      const [ey, em] = keys[keys.length - 1].split('-').map(Number);
      let y = sy;
      let m = sm;
      let guard = 0;
      while ((y < ey || (y === ey && m <= em)) && guard++ < 600) {
        out.push(`${y}-${String(m).padStart(2, '0')}`);
        m++;
        if (m > 12) {
          m = 1;
          y++;
        }
      }
      return out;
    }

    let cur = parseLocalDate(keys[0]);
    const end = parseLocalDate(keys[keys.length - 1]);
    if (!cur || !end) return keys;

    let guard = 0;
    while (cur <= end && guard++ < 400) {
      out.push(toLocalISODate(cur));
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
    }
    return out;
  }

  private persist(): void {
    const data = this._transactions().map((t) => ({ ...t, date: t.date.toISOString() }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* storage full – ignore */
    }
  }

  private applyFilters(txns: Transaction[], f: FilterState): Transaction[] {
    return txns.filter((t) => {
      if (f.categories.length && !f.categories.includes(t.category)) return false;
      if (f.searchText) {
        const q = f.searchText.toLowerCase();
        if (
          !t.description.toLowerCase().includes(q) &&
          !t.details.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (f.amountMin !== null && Math.abs(t.amount) < f.amountMin) return false;
      if (f.amountMax !== null && Math.abs(t.amount) > f.amountMax) return false;
      if (f.onlyExpenses && t.amount >= 0) return false;
      if (f.onlyIncome && t.amount <= 0) return false;
      return true;
    });
  }
}
