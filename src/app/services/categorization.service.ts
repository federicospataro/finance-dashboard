import { Injectable } from '@angular/core';

/** Keyword → category mapping rule */
interface CategorizationRule {
  keywords: string[];
  category: string;
}

/**
 * Brand palette for known categories.
 * Covers all categories seen in Intesa Sanpaolo exports plus
 * custom ones added by the rule engine.
 */
export const CATEGORY_COLORS: Record<string, string> = {
  'Generi alimentari e supermercato': '#10b981',
  'Ristoranti e bar':                 '#f59e0b',
  'Stipendi e pensioni':              '#6366f1',
  'Corsi e sport':                    '#06b6d4',
  'Pedaggi e Telepass':               '#8b5cf6',
  'Manutenzione casa':                '#f97316',
  'Hi-tech e informatica':            '#3b82f6',
  'Abbigliamento e accessori':        '#ec4899',
  'Regali':                           '#84cc16',
  'Domiciliazioni e Utenze':          '#ef4444',
  'Spese mediche':                    '#14b8a6',
  'Trasporti varie':                  '#a78bfa',
  'Casa varie':                       '#fb923c',
  'Addebiti vari':                    '#94a3b8',
  'Prelievi':                         '#64748b',
  'Bonifici ricevuti':                '#34d399',
  "Libri, film e musica":             '#f43f5e',
  'Treno, aereo, nave':               '#0ea5e9',
  'Tempo libero varie':               '#d946ef',
  'Altre uscite':                     '#64748b',
  'Shopping online':                  '#f472b6',
  'Abbonamenti':                      '#a855f7',
  'Telefonia':                        '#22d3ee',
};

/** Returns a deterministic color for any category string */
export function getCategoryColor(category: string): string {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];

  // Fallback: hash the category name to a hue
  let hash = 0;
  for (const ch of category) hash = ch.charCodeAt(0) + ((hash << 5) - hash);
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 65%, 55%)`;
}

/** Storage key for user-defined category overrides */
const RULES_STORAGE_KEY = 'financeiq_category_rules';

/**
 * Rule-based smart categorization service.
 * Users can override default rules; overrides are persisted in localStorage.
 */
@Injectable({ providedIn: 'root' })
export class CategorizationService {
  /** Built-in rules applied when the CSV category is generic ("Altre uscite") */
  private readonly defaultRules: CategorizationRule[] = [
    { keywords: ['esselunga', 'coop', 'lidl', 'eurospin', 'iper ', 'iper\t', 'supermercato', 'penny', 'carrefour', 'pam ', 'conad', 'md ', 'simply', 'sigma', 'bennet'], category: 'Generi alimentari e supermercato' },
    { keywords: ['mcdonald', "mc donald", 'pizza', 'sushi', 'bar ', 'bar\t', 'ristorante', 'popeyes', 'deliveroo', 'glovo', 'just eat', 'justeat', 'ecooking', 'panda food', 'fradiavolo', 'bouvette', 'atlantic di', 'east river', 'mood market', 'dora dora', 'svinazzando', 'martino bar', 'amy sushi', 'la pizza', 'imprese turistiche bar', 'i love poke', 'shanghai di'], category: 'Ristoranti e bar' },
    { keywords: ['stipendio', 'pensione', 'pwc', 'salario', 'retribuzione', 'sala '], category: 'Stipendi e pensioni' },
    { keywords: ['wellhub', 'decathlon', 'palestra', 'gym', 'dromokart', 'b school', 'sport'], category: 'Corsi e sport' },
    { keywords: ['telepass', 'autostrada', 'miser direz', 'pedaggi'], category: 'Pedaggi e Telepass' },
    { keywords: ['amazon', 'amzn'], category: 'Shopping online' },
    { keywords: ['paypal'], category: 'Altre uscite' },  // PayPal is ambiguous – keep generic
    { keywords: ['iliad', 'vodafone', 'tim ', '\btim\b', 'wind3', 'fastweb'], category: 'Telefonia' },
    { keywords: ['netflix', 'spotify', 'disney', 'claude.ai', 'openai', 'chatgpt', 'apple.com/bill', 'google one'], category: 'Abbonamenti' },
    { keywords: ['farmaci', 'farmacia', 'medic', 'sanitari', 'poliambulatorio', 'clinica', 'dottore', 'sapol'], category: 'Spese mediche' },
    { keywords: ['prelievo', 'atm', 'sportello'], category: 'Prelievi' },
    { keywords: ['trenord', 'trenitalia', 'fnm*', 'italo', 'metro ', 'atm ', 'atc ', 'bus ', 'tram ', 'cassina de pecchi', 'cimiano m2'], category: 'Trasporti varie' },
    { keywords: ['affitto', 'canone locazione', 'rent'], category: 'Casa varie' },
    { keywords: ['luce', 'gas', 'enel', 'eni gas', 'a2a', 'hera', 'acqua', 'condominio', 'tari', 'tasi'], category: 'Domiciliazioni e Utenze' },
    { keywords: ['bonifico disposto da universita', 'rimborso'], category: 'Bonifici ricevuti' },
    { keywords: ['regalo', 'regalo ', 'regali'], category: 'Regali' },
    { keywords: ['libreria', 'feltrinelli', 'mondadori', 'edicola', 'libri'], category: "Libri, film e musica" },
    { keywords: ['ryanair', 'easyjet', 'alitalia', 'ita airways', 'lufthansa', 'aeroporto', 'volo', 'treno'], category: 'Treno, aereo, nave' },
    { keywords: ['zalando', 'zara', 'h&m', 'terranova', 'bershka', 'pull&bear', 'mango', 'shein'], category: 'Abbigliamento e accessori' },
    { keywords: ['apple store', 'mediaworld', 'euronics', 'expert', 'unieuro', 'hi-tech', 'informatica'], category: 'Hi-tech e informatica' },
  ];

  /** User-defined custom rules (loaded from localStorage) */
  private customRules: CategorizationRule[] = [];

  constructor() {
    this.loadCustomRules();
  }

  /**
   * Try to determine a category from description + details text.
   * Returns null if no rule matches (caller keeps the original CSV category).
   */
  categorize(description: string, details: string): string | null {
    const text = `${description} ${details}`.toLowerCase();

    // Custom rules take priority over default rules
    for (const rule of [...this.customRules, ...this.defaultRules]) {
      if (rule.keywords.some((kw) => text.includes(kw.toLowerCase()))) {
        return rule.category;
      }
    }
    return null;
  }

  /** Save a custom keyword → category mapping */
  addCustomRule(keyword: string, category: string): void {
    this.customRules.push({ keywords: [keyword.toLowerCase()], category });
    this.saveCustomRules();
  }

  /** Remove a custom rule by keyword */
  removeCustomRule(keyword: string): void {
    this.customRules = this.customRules.filter(
      (r) => !r.keywords.includes(keyword.toLowerCase())
    );
    this.saveCustomRules();
  }

  getCustomRules(): CategorizationRule[] {
    return this.customRules;
  }

  private saveCustomRules(): void {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(this.customRules));
  }

  private loadCustomRules(): void {
    try {
      const raw = localStorage.getItem(RULES_STORAGE_KEY);
      if (raw) this.customRules = JSON.parse(raw);
    } catch {
      this.customRules = [];
    }
  }
}
