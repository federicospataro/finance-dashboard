import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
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

        <!-- Mobile drawer backdrop -->
        @if (isMobile() && mobileMenu()) {
          <div class="drawer-backdrop" (click)="mobileMenu.set(false)"></div>
        }

        <!-- ── Sidebar ──────────────────────────────────────────────────────── -->
        <aside
          class="sidebar"
          [class.collapsed]="collapsed() && !isMobile()"
          [class.mobile-open]="mobileMenu()"
        >
          <div class="sidebar-top">
            <div class="logo">
              <span class="logo-icon">💳</span>
              @if (showLabels()) {
                <span class="logo-text">FinanceIQ</span>
              }
            </div>
            @if (isMobile()) {
              <button class="collapse-btn" (click)="mobileMenu.set(false)" [attr.aria-label]="ui.t('nav.menu_close')">
                ✕
              </button>
            } @else {
              <button class="collapse-btn" (click)="toggleCollapse()">
                {{ collapsed() ? '›' : '‹' }}
              </button>
            }
          </div>

          <!-- Navigation -->
          <nav class="sidebar-nav">
            @for (item of navItems; track item.id) {
              <button
                class="nav-item"
                [class.active]="section() === item.id"
                (click)="goTo(item.id)"
                [title]="ui.t(item.labelKey)"
              >
                <span class="nav-icon">{{ item.icon }}</span>
                @if (showLabels()) {
                  <span class="nav-label">{{ ui.t(item.labelKey) }}</span>
                }
              </button>
            }
          </nav>

          <!-- Bottom: balance pill -->
          @if (showLabels()) {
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
            <button
              class="icon-btn menu-btn"
              (click)="toggleMobileMenu()"
              [attr.aria-label]="ui.t('nav.menu')"
            >☰</button>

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

              <!-- Actions: inline on desktop, dropdown on mobile -->
              <div class="topbar-actions" [class.open]="actionsOpen()">
                <div class="topbar-divider"></div>

                <button class="btn btn--ghost btn--sm" (click)="addMoreInput.click(); closeActions()">
                  ➕ {{ ui.t('action.add_csv') }}
                </button>
                <button
                  class="btn btn--ghost btn--sm"
                  (click)="state.exportCsv(); closeActions()"
                  [title]="ui.t('action.export_csv_hint')"
                >
                  ⬇️ {{ ui.t('action.export_csv') }}
                </button>
                <button
                  class="btn btn--ghost btn--sm"
                  (click)="state.exportJson(); closeActions()"
                  [title]="ui.t('action.export_json_hint')"
                >
                  ⬇️ {{ ui.t('action.export') }}
                </button>
                <button
                  class="btn btn--ghost btn--sm"
                  (click)="dedupe(); closeActions()"
                  [title]="ui.t('action.dedupe_hint')"
                >
                  🧹 {{ ui.t('action.dedupe') }}
                </button>
                <button class="btn btn--danger btn--sm" (click)="clearData(); closeActions()">
                  🗑️ {{ ui.t('action.clear') }}
                </button>
              </div>

              <button
                class="icon-btn more-btn"
                (click)="toggleActions()"
                [class.active]="actionsOpen()"
                [attr.aria-label]="ui.t('action.more')"
              >⋯</button>

              @if (actionsOpen()) {
                <div class="actions-backdrop" (click)="closeActions()"></div>
              }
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

      <!-- Nuova versione della PWA pronta -->
      @if (updateAvailable()) {
        <button class="update-banner" (click)="reloadForUpdate()">
          🔄 {{ ui.t('app.update_available') }}
        </button>
      }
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
      position: relative;
    }

    .topbar-divider {
      width: 1px;
      height: 20px;
      background: var(--border);
      margin: 0 4px;
    }

    /* Icon button (hamburger / more) */
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      flex-shrink: 0;
      background: var(--bg-input);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      color: var(--text-primary);
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      transition: all var(--transition);

      &:hover, &.active { border-color: var(--accent); color: var(--accent); }
    }

    .menu-btn, .more-btn { display: none; }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .actions-backdrop {
      position: fixed;
      inset: 0;
      z-index: 140;
      background: transparent;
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
      /* Sidebar → off-canvas drawer */
      .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        width: min(82vw, 280px);
        height: 100%;
        z-index: 300;
        transform: translateX(-105%);
        transition: transform 0.25s ease;
        box-shadow: 8px 0 30px rgba(2, 6, 23, 0.25);
        padding-top: env(safe-area-inset-top);
        padding-bottom: env(safe-area-inset-bottom);

        &.mobile-open { transform: translateX(0); }
        &.collapsed    { width: min(82vw, 280px); }
      }

      .drawer-backdrop {
        position: fixed;
        inset: 0;
        z-index: 290;
        background: rgba(2, 6, 23, 0.55);
      }

      .main-area { width: 100%; }

      /* Topbar: hamburger + title + compact buttons */
      .topbar {
        padding: calc(10px + env(safe-area-inset-top)) 12px 10px;
        gap: 8px;
      }

      .menu-btn { display: inline-flex; }

      .page-title {
        flex: 1;
        min-width: 0;
        font-size: 0.95rem;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .collapse-btn { width: 28px; height: 28px; }

      .period-slot { padding: 12px 12px 0; }

      .content-area { padding: 12px 12px calc(20px + env(safe-area-inset-bottom)); }

      /* Actions become a dropdown opened by the "⋯" button */
      .more-btn { display: inline-flex; }

      .topbar-actions {
        display: none;

        &.open {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 6px;
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          width: min(300px, calc(100vw - 24px));
          padding: 8px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: var(--radius-md);
          box-shadow: 0 12px 32px rgba(2, 6, 23, 0.28);
          z-index: 150;

          .btn {
            justify-content: flex-start;
            width: 100%;
            padding: 10px 12px;
            font-size: 13px;
          }
        }
      }

      .topbar-divider { display: none; }
    }

    .update-banner {
      position: fixed;
      left: 50%;
      bottom: calc(16px + env(safe-area-inset-bottom));
      transform: translateX(-50%);
      z-index: 400;
      padding: 12px 18px;
      border: none;
      border-radius: 100px;
      background: var(--accent);
      color: #fff;
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      box-shadow: 0 10px 30px rgba(99, 102, 241, 0.45);
      cursor: pointer;
      max-width: calc(100vw - 32px);
    }

    /* Tablet / small desktop: keep everything reachable */
    @media (max-width: 1024px) and (min-width: 769px) {
      .topbar { padding: 12px 18px; gap: 10px; }
      .topbar-right { gap: 4px; }
      .period-slot, .content-area { padding-left: 18px; padding-right: 18px; }
    }
  `],
})
export class AppComponent implements OnInit, OnDestroy {
  state   = inject(AppStateService);
  parser  = inject(StatementParserService);
  ui      = inject(UiService);

  readonly formatEur = formatEur;

  section  = signal<Section>('overview');
  collapsed = signal(false);

  /** Mobile layout (< 768px): sidebar becomes an off-canvas drawer */
  /** PWA update banner */
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  updateAvailable = signal(false);

  isMobile    = signal(false);
  mobileMenu  = signal(false);
  actionsOpen = signal(false);

  /**
   * iOS Safari ignora `user-scalable=no` in alcuni contesti: blocchiamo il
   * pinch-zoom con l'evento non standard `gesturestart` (WebKit).
   * Per riabilitare lo zoom basta rimuovere questo listener.
   */
  private readonly blockGesture = (e: Event) => e.preventDefault();

  private mediaQuery?: MediaQueryList;
  private readonly onMediaChange = (e: MediaQueryListEvent) => {
    this.isMobile.set(e.matches);
    if (!e.matches) this.mobileMenu.set(false);
  };

  hasData = computed(() => this.state.transactions().length > 0);

  /** Labels visible: always on mobile, only when not collapsed on desktop */
  showLabels = computed(() => this.isMobile() || !this.collapsed());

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

    this.mediaQuery = window.matchMedia('(max-width: 768px)');
    this.isMobile.set(this.mediaQuery.matches);
    this.mediaQuery.addEventListener('change', this.onMediaChange);

    document.addEventListener('gesturestart', this.blockGesture, { passive: false });


    // Notify when a new version of the PWA has been downloaded
    if (this.swUpdate?.isEnabled) {
      this.swUpdate.versionUpdates.subscribe((event) => {
        if (event.type === 'VERSION_READY') this.updateAvailable.set(true);
      });
    }
  }

  /** Reload to activate the freshly downloaded version */
  reloadForUpdate(): void {
    this.updateAvailable.set(false);
    document.location.reload();
  }

  ngOnDestroy(): void {
    this.mediaQuery?.removeEventListener('change', this.onMediaChange);
    document.removeEventListener('gesturestart', this.blockGesture);
  }

  toggleCollapse(): void { this.collapsed.update((v) => !v); }

  toggleMobileMenu(): void {
    this.actionsOpen.set(false);
    this.mobileMenu.update((v) => !v);
  }

  toggleActions(): void {
    this.mobileMenu.set(false);
    this.actionsOpen.update((v) => !v);
  }

  closeActions(): void { this.actionsOpen.set(false); }

  /** Navigate and close the mobile drawer */
  goTo(section: Section): void {
    this.section.set(section);
    this.mobileMenu.set(false);
    this.actionsOpen.set(false);
  }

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
