import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppStateService, formatEur } from './services/app-state.service';
import { StatementParserService } from './services/statement-parser.service';
import { UiService } from './services/ui.service';
import { UploadComponent } from './components/upload/upload.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { ChartsComponent } from './components/charts/charts.component';
import { FiltersComponent } from './components/filters/filters.component';
import { TransactionsTableComponent } from './components/transactions-table/transactions-table.component';
import { InsightsComponent } from './components/insights/insights.component';
import { PeriodFilterComponent } from './components/period-filter/period-filter.component';
import { RecurringComponent } from './components/recurring/recurring.component';

type Section = 'overview' | 'charts' | 'recurring' | 'transactions';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    UploadComponent,
    DashboardComponent,
    ChartsComponent,
    FiltersComponent,
    TransactionsTableComponent,
    InsightsComponent,
    PeriodFilterComponent,
    RecurringComponent,
  ],

  template: `
    <!-- ── Upload screen ───────────────────────────────────────────────────── -->
    @if (!hasData()) {
      <!-- Theme / Lang toggles even on upload screen -->
      <div class="upload-controls">
        <button class="btn btn--ghost btn--sm" (click)="ui.toggleTheme()">
          {{ ui.isDark() ? ui.t('toggle.to_light') : ui.t('toggle.to_dark') }}
        </button>
        <button class="btn btn--ghost btn--sm" (click)="ui.toggleLang()">
          {{ ui.t('toggle.lang') }}
        </button>
      </div>
      <app-upload (uploaded)="onUploaded()" />
    }

    <!-- ── Main dashboard ─────────────────────────────────────────────────── -->
    @if (hasData()) {
      <div class="app-shell">

        <!-- ── Sidebar ──────────────────────────────────────────────────────── -->
        <aside class="sidebar" [class.collapsed]="collapsed()">
          <div class="sidebar-top">
            <div class="logo">
              <span class="logo-icon">💳</span>
              @if (!collapsed()) {
                <span class="logo-text">FinanceIQ</span>
              }
            </div>
            <button class="collapse-btn" (click)="toggleCollapse()">
              {{ collapsed() ? '›' : '‹' }}
            </button>
          </div>

          <!-- Navigation -->
          <nav class="sidebar-nav">
            @for (item of navItems; track item.id) {
              <button
                class="nav-item"
                [class.active]="section() === item.id"
                (click)="section.set(item.id)"
                [title]="ui.t(item.labelKey)"
              >
                <span class="nav-icon">{{ item.icon }}</span>
                @if (!collapsed()) {
                  <span class="nav-label">{{ ui.t(item.labelKey) }}</span>
                }
              </button>
            }
          </nav>

          <!-- Bottom: balance pill -->
          @if (!collapsed()) {
            <div class="sidebar-bottom">
              <div class="balance-pill">
                <span class="balance-label">{{ ui.t('stat.actual_balance') }}</span>
                @if (state.manualBalance() !== null) {
                  <span class="balance-value" [class.positive]="state.currentBalance() >= 0" [class.negative]="state.currentBalance() < 0">
                    {{ formatEur(state.currentBalance()) }}
                  </span>
                  @if (state.balanceAdjustment() !== 0) {
                    <span class="balance-sublabel">
                      {{ ui.t('stat.excluded_effect') }}:
                      {{ formatEur(state.balanceAdjustment(), true) }}
                    </span>
                  }
                } @else {
                  <span class="balance-value muted">{{ formatEur(state.currentBalance()) }}</span>
                  <span class="balance-sublabel">{{ ui.t('stat.csv_net') }}</span>
                }
              </div>
            </div>
          }
        </aside>

        <!-- ── Main area ─────────────────────────────────────────────────────── -->
        <main class="main-area">

          <!-- Topbar -->
          <header class="topbar">
            <h1 class="page-title">{{ ui.t(currentSection().labelKey) }}</h1>

            <div class="topbar-right">
              <!-- Theme toggle -->
              <button
                class="btn btn--ghost btn--sm"
                (click)="ui.toggleTheme()"
                [title]="ui.isDark() ? ui.t('toggle.to_light') : ui.t('toggle.to_dark')"
              >
                {{ ui.isDark() ? '☀️' : '🌙' }}
              </button>

              <!-- Language toggle -->
              <button class="btn btn--ghost btn--sm" (click)="ui.toggleLang()">
                {{ ui.t('toggle.lang') }}
              </button>

              <div class="topbar-divider"></div>

              <button class="btn btn--ghost btn--sm" (click)="addMoreInput.click()">
                ➕ {{ ui.t('action.add_csv') }}
              </button>
              <button
                class="btn btn--ghost btn--sm"
                (click)="state.exportCsv()"
                [title]="ui.t('action.export_csv_hint')"
              >
                ⬇️ {{ ui.t('action.export_csv') }}
              </button>
              <button
                class="btn btn--ghost btn--sm"
                (click)="state.exportJson()"
                [title]="ui.t('action.export_json_hint')"
              >
                ⬇️ {{ ui.t('action.export') }}
              </button>
              <button
                class="btn btn--ghost btn--sm"
                (click)="dedupe()"
                [title]="ui.t('action.dedupe_hint')"
              >
                🧹 {{ ui.t('action.dedupe') }}
              </button>
              <button class="btn btn--danger btn--sm" (click)="clearData()">
                🗑️ {{ ui.t('action.clear') }}
              </button>
            </div>
          </header>

          <!-- Hidden file input for "add more" -->
          <input
            #addMoreInput
            type="file"
            accept=".csv,.xlsx,.xls,.xlsm"
            style="display:none"
            (change)="onAddMore($event)"
          />

          <!-- Global period selector (applies to every section) -->
          <div class="period-slot">
            <app-period-filter />
          </div>

          <!-- Content -->
          <div class="content-area">
            @if (section() === 'overview') {
              <app-dashboard />
              <app-insights />
              <app-charts />
            }
            @if (section() === 'charts') {
              <app-charts />
            }
            @if (section() === 'recurring') {
              <app-recurring />
            }
            @if (section() === 'transactions') {
              <app-filters />
              <div class="card">
                <app-transactions-table />
              </div>
            }
          </div>
        </main>
      </div>
    }
  `,
  styles: [`
    /* ── Upload controls overlay ──────────────────────────────────────────── */
    .upload-controls {
      position: fixed;
      top: 16px;
      right: 16px;
      display: flex;
      gap: 8px;
      z-index: 999;
    }

    /* ── App shell ────────────────────────────────────────────────────────── */
    .app-shell {
      display: flex;
      min-height: 100vh;
      background: var(--bg-primary);
    }

    /* ── Sidebar ──────────────────────────────────────────────────────────── */
    .sidebar {
      width: 220px;
      min-height: 100vh;
      background: var(--bg-secondary);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      position: sticky;
      top: 0;
      height: 100vh;
      flex-shrink: 0;
      transition: width var(--transition);
      overflow: hidden;

      &.collapsed { width: 64px; }
    }

    .sidebar-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 20px 14px 16px;
      border-bottom: 1px solid var(--border);
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
      overflow: hidden;

      .logo-icon { font-size: 1.4rem; flex-shrink: 0; }

      .logo-text {
        font-size: 16px;
        font-weight: 900;
        background: linear-gradient(135deg, #6366f1, #a78bfa);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        white-space: nowrap;
      }
    }

    .collapse-btn {
      background: none;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      color: var(--text-muted);
      cursor: pointer;
      font-size: 14px;
      width: 24px; height: 24px;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
      transition: all var(--transition);
      &:hover { color: var(--text-primary); border-color: var(--border-hover); }
    }

    .sidebar-nav {
      flex: 1;
      padding: 12px 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      border: none;
      background: none;
      color: var(--text-secondary);
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--transition);
      width: 100%;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;

      &:hover { background: var(--bg-card); color: var(--text-primary); }

      &.active {
        background: var(--accent-glow);
        color: var(--accent);
        font-weight: 700;
      }
    }

    .nav-icon  { font-size: 1.1rem; flex-shrink: 0; }
    .nav-label { overflow: hidden; text-overflow: ellipsis; }

    .sidebar-bottom {
      padding: 16px;
      border-top: 1px solid var(--border);
    }

    .balance-pill {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 12px;
      box-shadow: var(--shadow-sm);

      .balance-label {
        display: block;
        font-size: 10px;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.08em;
        margin-bottom: 6px;
      }

      .balance-sublabel {
        display: block;
        font-size: 10px;
        color: var(--text-muted);
        margin-top: 2px;
      }

      .balance-value {
        display: block;
        font-size: 16px;
        font-weight: 800;
        letter-spacing: -0.02em;

        &.positive { color: var(--green); }
        &.negative { color: var(--red); }
        &.muted    { color: var(--text-secondary); }
      }
    }

    /* ── Main area ────────────────────────────────────────────────────────── */
    .main-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
    }

    /* ── Topbar ───────────────────────────────────────────────────────────── */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 28px;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 100;
      gap: 16px;
    }

    .page-title {
      font-size: 1rem;
      font-weight: 700;
      white-space: nowrap;
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .topbar-divider {
      width: 1px;
      height: 20px;
      background: var(--border);
      margin: 0 4px;
    }

    /* ── Content ──────────────────────────────────────────────────────────── */
    .period-slot {
      padding: 20px 28px 0;
      @media (max-width: 768px) { padding: 12px 16px 0; }
    }

    .content-area {
      flex: 1;
      padding: 28px 28px;
      overflow-y: auto;
      max-width: 1600px;
      width: 100%;

      @media (max-width: 768px) { padding: 16px; }
    }

    /* ── Responsive ───────────────────────────────────────────────────────── */
    @media (max-width: 768px) {
      .sidebar { display: none; }
      .topbar  { padding: 10px 16px; }
    }
  `],
})
export class AppComponent implements OnInit {
  state   = inject(AppStateService);
  parser  = inject(StatementParserService);
  ui      = inject(UiService);

  readonly formatEur = formatEur;

  section  = signal<Section>('overview');
  collapsed = signal(false);

  hasData = computed(() => this.state.transactions().length > 0);

  readonly navItems: { id: Section; icon: string; labelKey: string }[] = [
    { id: 'overview',      icon: '🏠', labelKey: 'nav.overview' },
    { id: 'charts',        icon: '📊', labelKey: 'nav.charts' },
    { id: 'recurring',     icon: '🔁', labelKey: 'nav.recurring' },
    { id: 'transactions',  icon: '📋', labelKey: 'nav.transactions' },
  ];

  currentSection = computed(() =>
    this.navItems.find((n) => n.id === this.section()) ?? this.navItems[0]
  );

  ngOnInit(): void {
    this.state.hydrateFromStorage();
  }

  toggleCollapse(): void { this.collapsed.update((v) => !v); }

  onUploaded(): void {
    this.section.set('overview');
  }

  clearData(): void {
    const msg = this.ui.t('app.clear_confirm');
    if (confirm(msg)) this.state.clearAll();
  }

  /** Repair duplicated rows (also fixes data saved by older app versions) */
  dedupe(): void {
    const removed = this.state.removeDuplicates();
    alert(
      removed > 0
        ? `✓ ${removed} ${this.ui.t('app.dedupe_removed')}`
        : this.ui.t('app.dedupe_none')
    );
  }

  async onAddMore(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (!file) return;

    try {
      const txns = await this.parser.parseFile(file);
      const { added, duplicates } = this.state.mergeTransactions(txns);
      const parts: string[] = [
        `✓ ${added} ${this.ui.t('app.merge_new')}`,
      ];
      if (duplicates > 0) parts.push(`${duplicates} ${this.ui.t('app.merge_dup')}`);
      alert(parts.join(' · '));
    } catch (err: unknown) {
      alert(this.ui.t('app.merge_error') + (err instanceof Error ? err.message : ''));
    } finally {
      input.value = '';
    }
  }
}
