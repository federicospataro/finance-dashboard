/** Core transaction model after CSV / Excel normalization */
export interface Transaction {
  id: string;
  date: Date;
  /** Short operation name (Operazione column) */
  description: string;
  /** Full details / narration (Dettagli column) */
  details: string;
  /** Positive = income, negative = expense (EUR) */
  amount: number;
  /** Current category (user can override) */
  category: string;
  /** Original category from the bank file */
  originalCategory: string;
  account: string;
  currency: string;
  /**
   * `true` = transaction temporarily excluded: it does not count in any
   * chart / statistic and it is hidden from reports (but still listed in the
   * transactions table so the user can re-include it).
   */
  excluded: boolean;
  /**
   * 0-based index of this row among the identical rows of the same file.
   * Together with the content hash it makes the id unique per occurrence,
   * so merging two overlapping exports never duplicates nor drops rows.
   */
  occurrence: number;
}

/** Table-only filters (the global period lives in PeriodState) */
export interface FilterState {
  categories: string[];     // empty = all
  searchText: string;
  amountMin: number | null;
  amountMax: number | null;
  onlyExpenses: boolean;
  onlyIncome:   boolean;
  /** Show excluded transactions in the table (default true, so they can be re-enabled) */
  showExcluded: boolean;
}

/** Quick-range presets for the global period selector */
export type PeriodPreset =
  | 'all'
  | 'thisMonth'
  | 'lastMonth'
  | 'last3'
  | 'last6'
  | 'thisYear'
  | 'custom';

/** Global period applied to every section of the app */
export interface PeriodState {
  /** ISO date (YYYY-MM-DD) or null = no lower bound */
  from: string | null;
  /** ISO date (YYYY-MM-DD) or null = no upper bound */
  to: string | null;
  preset: PeriodPreset;
}

/** Per-bucket aggregated data used for charts */
export interface MonthlyData {
  /** YYYY-MM (monthly bucket) or YYYY-MM-DD (daily bucket) */
  month: string;
  /** Human-readable e.g. "Mar 2026" or "23 giu" */
  label: string;
  income:   number;
  expenses: number;
  /** income + expenses (expenses are negative so net = income - |expenses|) */
  net: number;
}

/** Overall summary stats shown on the dashboard */
export interface DashboardStats {
  /** Balance at the end of the selected period (manual balance anchored) */
  totalBalance:  number;
  totalIncome:   number;
  totalExpenses: number;
  netSavings:    number;
  /** Reference month = end of the selected period (or last transaction) */
  currentMonthIncome:    number;
  currentMonthExpenses:  number;
  /** Previous calendar month */
  previousMonthIncome:   number;
  previousMonthExpenses: number;
  /** YYYY-MM of the reference month */
  referenceMonth: string;
  transactionCount: number;
}

/** One slice in the expense-by-category pie chart */
export interface CategoryStat {
  category: string;
  amount:   number;
  pct:      number;   // percentage of total expenses
  color:    string;
}

/** Insight highlight card data */
export interface Insight {
  icon:    string;
  label:   string;
  value:   string;
  subtext: string;
  trend?:  'up' | 'down' | 'neutral';
}

/** Default empty table-filter state */
export function defaultFilters(): FilterState {
  return {
    categories:   [],
    searchText:   '',
    amountMin:    null,
    amountMax:    null,
    onlyExpenses: false,
    onlyIncome:   false,
    showExcluded: true,
  };
}

/** Default global period = whole dataset */
export function defaultPeriod(): PeriodState {
  return { from: null, to: null, preset: 'all' };
}

