import { Injectable, signal } from '@angular/core';

type Lang = 'it' | 'en';

// ── Translation dictionaries ─────────────────────────────────────────────────

const it: Record<string, string> = {
  // Nav
  'nav.overview':     'Panoramica',
  'nav.charts':       'Grafici',
  'nav.transactions': 'Transazioni',

  // Topbar actions
  'action.add_csv': 'Aggiungi CSV',
  'action.export':  'Esporta JSON',
  'action.clear':   'Cancella tutto',

  // Upload screen
  'upload.subtitle':      'Dashboard Finanze Personali',
  'upload.drop':          'Trascina il tuo CSV qui',
  'upload.release':       'Rilascia per caricare',
  'upload.hint':          'o clicca per sfogliare · formato Intesa Sanpaolo',
  'upload.parsing':       'Analisi in corso…',
  'upload.error':         'Errore di analisi',
  'upload.retry':         'Clicca per riprovare',
  'upload.wrong_format':  'Carica un file .csv',

  // Dashboard stats
  'stat.actual_balance':  'Saldo Attuale',
  'stat.total_income':    'Entrate Totali',
  'stat.total_expenses':  'Uscite Totali',
  'stat.period_change':   'Variazione CSV',
  'stat.vs_last_month':   'vs mese scorso',
  'stat.this_month':      'questo mese',
  'stat.transactions':    'transazioni',
  'stat.balance_hint':    'Inserisci il saldo reale del conto per visualizzazioni accurate',
  'stat.balance_placeholder': 'Es. 5000.00',
  'stat.not_set':         'Non impostato — clicca per aggiungere',
  'stat.save':            'Salva',
  'stat.cancel':          'Annulla',
  'stat.csv_net':         'variazione dal CSV',

  // Section labels
  'section.overview': 'Panoramica',
  'section.loaded':   'transazioni caricate',

  // Insights
  'insights.title':           'Analisi',
  'insights.subtitle':        'Tendenze di spesa principali',
  'insight.monthly_change':   'Variazione Mensile',
  'insight.top_category':     'Categoria Principale',
  'insight.avg_daily':        'Spesa Media Giornaliera',
  'insight.top_day':          'Giorno con Più Spese',
  'insight.savings_rate':     'Tasso di Risparmio',
  'insight.vs_last_month':    'vs mese scorso',
  'insight.days_this_month':  'giorni questo mese',
  'insight.income_vs_all':    'entrate vs uscite (tutto il periodo)',
  'insight.pct_expenses':     'delle uscite',

  // Charts
  'charts.title':              'Grafici',
  'charts.subtitle':           'Visualizza le tue tendenze finanziarie',
  'chart.income_expenses':     'Entrate vs Uscite',
  'chart.income_expenses_sub': 'Confronto mensile',
  'chart.cumulative':          'Saldo Cumulativo',
  'chart.cumulative_sub':      'Totale progressivo nel tempo',
  'chart.by_category':         'Uscite per Categoria',
  'chart.by_category_sub':     'Dove vanno i tuoi soldi',
  'chart.monthly_net':         'Risparmio Mensile Netto',
  'chart.monthly_net_sub':     'Entrate meno uscite per mese',
  'chart.income':              'Entrate',
  'chart.expenses':            'Uscite',
  'chart.balance':             'Saldo',
  'chart.net':                 'Netto',

  // Filters
  'filter.title':             'Filtri',
  'filter.reset':             'Azzera',
  'filter.search':            'Cerca',
  'filter.search_placeholder':'Descrizione, esercente…',
  'filter.from':              'Dal',
  'filter.to':                'Al',
  'filter.category':          'Categoria',
  'filter.all_categories':    'Tutte le categorie',
  'filter.min_amount':        'Importo Min (€)',
  'filter.max_amount':        'Importo Max (€)',
  'filter.only_expenses':     '💸 Solo uscite',
  'filter.only_income':       '💚 Solo entrate',
  'filter.this_month':        'Questo mese',
  'filter.last_month':        'Mese scorso',
  'filter.last_3':            'Ultimi 3 mesi',
  'filter.this_year':         "Quest'anno",

  // Table
  'table.showing':       'Visualizzando',
  'table.of':            'di',
  'table.per_page':      'per pagina',
  'table.date':          'Data',
  'table.description':   'Descrizione',
  'table.amount':        'Importo',
  'table.category':      'Categoria',
  'table.actions':       'Azioni',
  'table.save':          'Salva',
  'table.cancel':        'Annulla',
  'table.no_results':    'Nessuna transazione corrisponde ai filtri selezionati.',
  'table.page':          'Pagina',
  'table.of_pages':      'di',
  'table.edit_category': 'Modifica categoria',
  'table.title':         'Transazioni',

  // App-level
  'app.clear_confirm': 'Cancellare tutte le transazioni caricate?',
  'app.merge_success': 'transazioni unite.',
  'app.merge_error':   'Errore di analisi: ',

  // Theme / language toggle labels
  'toggle.to_dark':  '🌙 Tema scuro',
  'toggle.to_light': '☀️ Tema chiaro',
  'toggle.lang':     'EN',
};

const en: Record<string, string> = {
  'nav.overview':     'Overview',
  'nav.charts':       'Charts',
  'nav.transactions': 'Transactions',

  'action.add_csv': 'Add CSV',
  'action.export':  'Export JSON',
  'action.clear':   'Clear all',

  'upload.subtitle':      'Personal Finance Dashboard',
  'upload.drop':          'Drop your CSV here',
  'upload.release':       'Release to upload',
  'upload.hint':          'or click to browse · Intesa Sanpaolo format',
  'upload.parsing':       'Parsing transactions…',
  'upload.error':         'Parse error',
  'upload.retry':         'Click to try again',
  'upload.wrong_format':  'Please upload a .csv file',

  'stat.actual_balance':  'Actual Balance',
  'stat.total_income':    'Total Income',
  'stat.total_expenses':  'Total Expenses',
  'stat.period_change':   'CSV Change',
  'stat.vs_last_month':   'vs last month',
  'stat.this_month':      'this month',
  'stat.transactions':    'transactions',
  'stat.balance_hint':    'Enter your real account balance for accurate display',
  'stat.balance_placeholder': 'e.g. 5000.00',
  'stat.not_set':         'Not set — click to add',
  'stat.save':            'Save',
  'stat.cancel':          'Cancel',
  'stat.csv_net':         'change from CSV',

  'section.overview': 'Overview',
  'section.loaded':   'transactions loaded',

  'insights.title':           'Insights',
  'insights.subtitle':        'Key spending patterns',
  'insight.monthly_change':   'Monthly Spending Change',
  'insight.top_category':     'Biggest Spend Category',
  'insight.avg_daily':        'Avg Daily Spending',
  'insight.top_day':          'Highest Spending Day',
  'insight.savings_rate':     'Savings Rate',
  'insight.vs_last_month':    'vs last month',
  'insight.days_this_month':  'days this month',
  'insight.income_vs_all':    'income vs expenses (all time)',
  'insight.pct_expenses':     'of expenses',

  'charts.title':              'Charts',
  'charts.subtitle':           'Visualize your financial trends',
  'chart.income_expenses':     'Income vs Expenses',
  'chart.income_expenses_sub': 'Monthly comparison',
  'chart.cumulative':          'Cumulative Balance',
  'chart.cumulative_sub':      'Running total over time',
  'chart.by_category':         'Expenses by Category',
  'chart.by_category_sub':     'Where your money goes',
  'chart.monthly_net':         'Monthly Net Savings',
  'chart.monthly_net_sub':     'Income minus expenses per month',
  'chart.income':              'Income',
  'chart.expenses':            'Expenses',
  'chart.balance':             'Balance',
  'chart.net':                 'Net',

  'filter.title':             'Filters',
  'filter.reset':             'Reset',
  'filter.search':            'Search',
  'filter.search_placeholder':'Description, merchant…',
  'filter.from':              'From',
  'filter.to':                'To',
  'filter.category':          'Category',
  'filter.all_categories':    'All categories',
  'filter.min_amount':        'Min Amount (€)',
  'filter.max_amount':        'Max Amount (€)',
  'filter.only_expenses':     '💸 Expenses only',
  'filter.only_income':       '💚 Income only',
  'filter.this_month':        'This month',
  'filter.last_month':        'Last month',
  'filter.last_3':            'Last 3 months',
  'filter.this_year':         'This year',

  'table.showing':       'Showing',
  'table.of':            'of',
  'table.per_page':      'per page',
  'table.date':          'Date',
  'table.description':   'Description',
  'table.amount':        'Amount',
  'table.category':      'Category',
  'table.actions':       'Actions',
  'table.save':          'Save',
  'table.cancel':        'Cancel',
  'table.no_results':    'No transactions match the current filters.',
  'table.page':          'Page',
  'table.of_pages':      'of',
  'table.edit_category': 'Edit category',
  'table.title':         'Transactions',

  'app.clear_confirm': 'Clear all loaded transactions?',
  'app.merge_success': 'transactions merged.',
  'app.merge_error':   'Parse error: ',

  'toggle.to_dark':  '🌙 Dark mode',
  'toggle.to_light': '☀️ Light mode',
  'toggle.lang':     'IT',
};

const DICTS: Record<Lang, Record<string, string>> = { it, en };

const LANG_KEY  = 'financeiq_lang';
const THEME_KEY = 'financeiq_theme';

/**
 * Central UI service – manages language (IT default) and theme (light default).
 * All translated strings are reactive: components that call t() inside a computed
 * or template automatically update when lang() changes.
 */
@Injectable({ providedIn: 'root' })
export class UiService {
  /** Current language – 'it' by default */
  readonly lang   = signal<Lang>('it');
  /** Dark mode flag – false (= light) by default */
  readonly isDark = signal<boolean>(false);

  constructor() {
    this.initLang();
    this.initTheme();
  }

  /** Translate a key. Reading this inside a computed/effect creates a reactive dependency on lang(). */
  t(key: string): string {
    const dict = DICTS[this.lang()];
    return dict[key] ?? DICTS.en[key] ?? key;
  }

  toggleLang(): void {
    this.lang.update((l) => (l === 'it' ? 'en' : 'it'));
    localStorage.setItem(LANG_KEY, this.lang());
  }

  toggleTheme(): void {
    this.isDark.update((v) => !v);
    this.applyTheme();
    localStorage.setItem(THEME_KEY, this.isDark() ? 'dark' : 'light');
  }

  // ── private init ─────────────────────────────────────────────────────────

  private initLang(): void {
    const saved = localStorage.getItem(LANG_KEY) as Lang | null;
    if (saved === 'en') this.lang.set('en');
  }

  private initTheme(): void {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') this.isDark.set(true);
    this.applyTheme();
  }

  private applyTheme(): void {
    document.documentElement.setAttribute(
      'data-theme',
      this.isDark() ? 'dark' : 'light'
    );
  }
}
