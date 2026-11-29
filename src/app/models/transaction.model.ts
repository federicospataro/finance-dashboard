/** Core transaction model after CSV normalization */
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
  /** Original category from the bank CSV */
  originalCategory: string;
  account: string;
  currency: string;
}

/** Active filter configuration */
export interface FilterState {
  dateFrom: string | null;  // ISO date string (YYYY-MM-DD)
  dateTo:   string | null;
  categories: string[];     // empty = all
  searchText: string;
  amountMin: number | null;
  amountMax: number | null;
  onlyExpenses: boolean;
  onlyIncome:   boolean;
}

/** Per-month aggregated data used for charts */
export interface MonthlyData {
  /** YYYY-MM label */
  month: string;
  /** Human-readable e.g. "Mar 2026" */
  label: string;
  income:   number;
  expenses: number;
  /** income + expenses (expenses are negative so net = income - |expenses|) */
  net: number;
}

/** Overall summary stats shown on the dashboard */
export interface DashboardStats {
  totalBalance:  number;
  totalIncome:   number;
  totalExpenses: number;
  netSavings:    number;
  /** Current calendar month */
  currentMonthIncome:    number;
  currentMonthExpenses:  number;
  /** Previous calendar month */
  previousMonthIncome:   number;
  previousMonthExpenses: number;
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

/** Default empty filter state */
export function defaultFilters(): FilterState {
  return {
    dateFrom:     null,
    dateTo:       null,
    categories:   [],
    searchText:   '',
    amountMin:    null,
    amountMax:    null,
    onlyExpenses: false,
    onlyIncome:   false,
  };
}
