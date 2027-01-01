import { Injectable, signal } from '@angular/core';

type Lang = 'it' | 'en';

// ── Translation dictionaries ─────────────────────────────────────────────────

const it: Record<string, string> = {
  // Nav
  'nav.overview':     'Panoramica',
  'nav.charts':       'Grafici',
  'nav.recurring':    'Ricorrenti',
  'nav.menu':         'Menu',
  'nav.menu_close':   'Chiudi menu',
  'nav.transactions': 'Transazioni',

  // Topbar actions
  'action.add_csv': 'Aggiungi file',
  'action.export':  'Esporta JSON',
  'action.export_csv': 'Esporta CSV',
  'action.more':       'Altre azioni',
  'action.export_csv_hint': 'Esporta tutte le transazioni in CSV: puoi reimportarlo in questa app per riavere tutto',
  'action.export_json_hint': 'Esporta tutte le transazioni in JSON',
  'action.clear':   'Cancella tutto',
  'action.dedupe':  'Duplicati',
  'action.dedupe_hint': 'Controlla e rimuovi le transazioni duplicate',

  // Upload screen
  'upload.subtitle':      'Dashboard Finanze Personali',
  'upload.drop':          'Trascina il tuo file Excel qui',
  'upload.release':       'Rilascia per caricare',
  'upload.hint':          'o clicca per sfogliare · Excel (.xlsx) o CSV Intesa Sanpaolo',
  'upload.parsing':       'Analisi in corso…',
  'upload.error':         'Errore di analisi',
  'upload.retry':         'Clicca per riprovare',
  'upload.wrong_format':  'Carica un file Excel (.xlsx) o CSV (.csv)',

  // Dashboard stats
  'stat.actual_balance':  'Saldo Attuale',
  'stat.total_income':    'Entrate Totali',
  'stat.total_expenses':  'Uscite Totali',
  'stat.period_change':   'Variazione Periodo',
  'stat.vs_last_month':   'vs mese scorso',
  'stat.this_month':      'questo mese',
  'stat.transactions':    'transazioni',
  'stat.balance_hint':    'Inserisci il saldo reale del conto: tutti i grafici vengono ricalcolati per terminare su questo valore',
  'stat.balance_placeholder': 'Es. 5000.00',
  'stat.not_set':         'Non impostato — clicca per aggiungere',
  'stat.save':            'Salva',
  'stat.cancel':          'Annulla',
  'stat.csv_net':         'variazione del periodo',
  'stat.start_balance':   'Saldo iniziale stimato',
  'stat.end_balance':     'Saldo a fine periodo',
  'stat.entered_on':      'al',
  'stat.real_balance':    'saldo reale',
  'stat.excluded_effect': 'effetto escluse',
  'stat.simulated':       'simulato',
  'stat.active_txns':     'transazioni considerate',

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
  'insight.days_in_period':   'giorni nel periodo',
  'insight.income_vs_all':    'entrate vs uscite (tutto il periodo)',
  'insight.pct_expenses':     'delle uscite',

  // Charts
  'charts.title':              'Grafici',
  'charts.subtitle':           'Visualizza le tue tendenze finanziarie',
  'chart.income_expenses':     'Entrate vs Uscite',
  'chart.income_expenses_sub': 'Confronto per mese o giorno',
  'chart.cumulative':          'Saldo Cumulativo',
  'chart.cumulative_sub':      'Saldo progressivo, ricostruito sul saldo reale',
  'chart.by_category':         'Uscite per Categoria',
  'chart.by_category_sub':     'Dove vanno i tuoi soldi',
  'chart.monthly_net':         'Risparmio Mensile Netto',
  'chart.monthly_net_sub':     'Entrate meno uscite per mese',
  'chart.income':              'Entrate',
  'chart.expenses':            'Uscite',
  'chart.balance':             'Saldo',
  'chart.net':                 'Netto',

  // Recurring monthly expenses
  'recurring.title':            'Spese ricorrenti mensili',
  'recurring.subtitle':         'Uscite che si ripetono ogni mese con regolarità',
  'recurring.note':             'Analisi su tutte le uscite non escluse, indipendentemente dal periodo selezionato. Le serie con pochi dati non entrano nei totali.',
  'recurring.monthly_expenses': 'Spese fisse mensili',
  'recurring.yearly_expenses':  'Spese fisse annue',
  'recurring.found':            'Ricorrenze mensili',
  'recurring.per_month':        'al mese',
  'recurring.series':           'serie ricorrenti',
  'recurring.uncertain':        'da verificare',
  'recurring.empty':            'Nessuna spesa ricorrente mensile trovata.',
  'recurring.occurrences':      'occorrenze',
  'recurring.next':             'prossima',
  'recurring.stopped':          'terminata',
  'recurring.to_verify':        'da verificare',
  'recurring.list_title':       'Dettaglio mensile',
  'recurring.every_about':      'circa ogni',
  'recurring.days':             'giorni',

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
  'filter.show_excluded':     'Mostra escluse',
  'filter.hide_excluded':     'Nascondi escluse',

  // Global period selector
  'period.title':       'Periodo',
  'period.all':         'Tutto',
  'period.this_month':  'Questo mese',
  'period.last_month':  'Mese scorso',
  'period.last_3':      'Ultimi 3 mesi',
  'period.last_6':      'Ultimi 6 mesi',
  'period.this_year':   "Quest'anno",
  'period.from':        'Dal',
  'period.to':          'Al',
  'period.reset':       'Tutto il periodo',
  'period.summary':     'transazioni nel periodo',
  'period.hint':        "I periodi rapidi sono calcolati sull'ultima transazione caricata",
  'period.active':      'Filtro periodo attivo',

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
  'table.sort_by':       'Ordina per',
  'table.sort_dir':      'Inverti ordinamento',
  'table.exclude':       'Includi nel resoconto (togli la spunta per escluderla)',
  'table.excluded':      'Esclusa',
  'table.exclude_filtered': 'Escludi filtrate',
  'table.include_all':   'Reintegra escluse',

  // App-level
  'app.clear_confirm': 'Cancellare tutte le transazioni caricate?',
  'app.merge_success': 'transazioni unite.',
  'app.merge_new':     'nuove',
  'app.merge_dup':     'già presenti',
  'app.merge_error':   'Errore di analisi: ',
  'app.dedupe_removed': 'duplicati rimossi.',
  'app.update_available': 'Nuova versione disponibile — tocca per aggiornare',
  'app.dedupe_none':    'Nessun duplicato trovato.',

  // Theme / language toggle labels
  'toggle.to_dark':  '🌙 Tema scuro',
  'toggle.to_light': '☀️ Tema chiaro',
  'toggle.lang':     'EN',
};

const en: Record<string, string> = {
  'nav.overview':     'Overview',
  'nav.charts':       'Charts',
  'nav.recurring':    'Recurring',
  'nav.menu':         'Menu',
  'nav.menu_close':   'Close menu',
  'nav.transactions': 'Transactions',

  'action.add_csv': 'Add file',
  'action.export':  'Export JSON',
  'action.export_csv': 'Export CSV',
  'action.more':       'More actions',
  'action.export_csv_hint': 'Export every transaction as CSV: import it back into this app to restore everything',
  'action.export_json_hint': 'Export every transaction as JSON',
  'action.clear':   'Clear all',
  'action.dedupe':  'Duplicates',
  'action.dedupe_hint': 'Check and remove duplicated transactions',

  'upload.subtitle':      'Personal Finance Dashboard',
  'upload.drop':          'Drop your Excel file here',
  'upload.release':       'Release to upload',
  'upload.hint':          'or click to browse · Excel (.xlsx) or CSV Intesa Sanpaolo',
  'upload.parsing':       'Parsing transactions…',
  'upload.error':         'Parse error',
  'upload.retry':         'Click to try again',
  'upload.wrong_format':  'Please upload an Excel (.xlsx) or CSV (.csv) file',

  'stat.actual_balance':  'Actual Balance',
  'stat.total_income':    'Total Income',
  'stat.total_expenses':  'Total Expenses',
  'stat.period_change':   'Period Change',
  'stat.vs_last_month':   'vs last month',
  'stat.this_month':      'this month',
  'stat.transactions':    'transactions',
  'stat.balance_hint':    'Enter your real account balance: every chart is shifted so it ends on this value',
  'stat.balance_placeholder': 'e.g. 5000.00',
  'stat.not_set':         'Not set — click to add',
  'stat.save':            'Save',
  'stat.cancel':          'Cancel',
  'stat.csv_net':         'change in period',
  'stat.start_balance':   'Estimated starting balance',
  'stat.end_balance':     'Balance at period end',
  'stat.entered_on':      'on',
  'stat.real_balance':    'real balance',
  'stat.excluded_effect': 'excluded effect',
  'stat.simulated':       'simulated',
  'stat.active_txns':     'transactions included',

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
  'insight.days_in_period':   'days in period',
  'insight.income_vs_all':    'income vs expenses (all time)',
  'insight.pct_expenses':     'of expenses',

  'charts.title':              'Charts',
  'charts.subtitle':           'Visualize your financial trends',
  'chart.income_expenses':     'Income vs Expenses',
  'chart.income_expenses_sub': 'Comparison per month or day',
  'chart.cumulative':          'Cumulative Balance',
  'chart.cumulative_sub':      'Running balance, rebuilt on the real balance',
  'chart.by_category':         'Expenses by Category',
  'chart.by_category_sub':     'Where your money goes',
  'chart.monthly_net':         'Monthly Net Savings',
  'chart.monthly_net_sub':     'Income minus expenses per month',
  'chart.income':              'Income',
  'chart.expenses':            'Expenses',
  'chart.balance':             'Balance',
  'chart.net':                 'Net',

  // Recurring monthly expenses
  'recurring.title':            'Monthly recurring expenses',
  'recurring.subtitle':         'Outgoing payments that repeat every month',
  'recurring.note':             'Analysis on all non-excluded expenses, regardless of the selected period. Series with too little data are not included in the totals.',
  'recurring.monthly_expenses': 'Fixed monthly expenses',
  'recurring.yearly_expenses':  'Fixed yearly expenses',
  'recurring.found':            'Monthly recurrences',
  'recurring.per_month':        'per month',
  'recurring.series':           'recurring series',
  'recurring.uncertain':        'to verify',
  'recurring.empty':            'No monthly recurring expenses found.',
  'recurring.occurrences':      'occurrences',
  'recurring.next':             'next',
  'recurring.stopped':          'stopped',
  'recurring.to_verify':        'to verify',
  'recurring.list_title':       'Monthly detail',
  'recurring.every_about':      'every ~',
  'recurring.days':             'days',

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
  'filter.show_excluded':     'Show excluded',
  'filter.hide_excluded':     'Hide excluded',

  // Global period selector
  'period.title':       'Period',
  'period.all':         'All',
  'period.this_month':  'This month',
  'period.last_month':  'Last month',
  'period.last_3':      'Last 3 months',
  'period.last_6':      'Last 6 months',
  'period.this_year':   'This year',
  'period.from':        'From',
  'period.to':          'To',
  'period.reset':       'Whole period',
  'period.summary':     'transactions in period',
  'period.hint':        'Quick periods are anchored to the last loaded transaction',
  'period.active':      'Period filter active',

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
  'table.sort_by':       'Sort by',
  'table.sort_dir':      'Reverse order',
  'table.exclude':       'Include in reports (uncheck to exclude)',
  'table.excluded':      'Excluded',
  'table.exclude_filtered': 'Exclude filtered',
  'table.include_all':   'Re-include excluded',

  'app.clear_confirm': 'Clear all loaded transactions?',
  'app.merge_success': 'transactions merged.',
  'app.merge_new':     'new',
  'app.merge_dup':     'already present',
  'app.merge_error':   'Parse error: ',
  'app.dedupe_removed': 'duplicates removed.',
  'app.update_available': 'New version available — tap to update',
  'app.dedupe_none':    'No duplicates found.',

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
