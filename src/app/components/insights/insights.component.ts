import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppStateService } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="insights-section">
      <div class="section-header">
        <div>
          <h2>💡 {{ ui.t('insights.title') }}</h2>
          <p class="section-subtitle">{{ ui.t('insights.subtitle') }}</p>
        </div>
      </div>

      <div class="insights-grid stagger">
        @for (insight of state.insights(); track insight.label) {
          <div class="insight-card card" [class]="trendClass(insight.trend)">
            <div class="insight-top">
              <span class="insight-icon">{{ insight.icon }}</span>
              <span class="insight-label">{{ insight.label }}</span>
            </div>
            <div class="insight-value">{{ insight.value }}</div>
            <div class="insight-sub">{{ insight.subtext }}</div>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .insights-section { margin-bottom: 32px; }

    .insights-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 14px;

      @media (max-width: 1400px) { grid-template-columns: repeat(3, 1fr); }
      @media (max-width: 900px)  { grid-template-columns: repeat(2, 1fr); }
      @media (max-width: 600px)  { grid-template-columns: 1fr; }
    }

    .insight-card {
      padding: 20px;
      border-left: 3px solid transparent;
      transition: transform var(--transition);

      &:hover { transform: translateY(-2px); }

      &.trend-up     { border-left-color: var(--green); }
      &.trend-down   { border-left-color: var(--red); }
      &.trend-neutral { border-left-color: var(--accent); }
    }

    .insight-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
    }

    .insight-icon { font-size: 1.2rem; }

    .insight-label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .insight-value {
      font-size: 1.2rem;
      font-weight: 800;
      color: var(--text-primary);
      letter-spacing: -0.02em;
      margin-bottom: 6px;
      word-break: break-word;
    }

    .insight-sub { font-size: 12px; color: var(--text-muted); }
  `],
})
export class InsightsComponent {
  state = inject(AppStateService);
  ui    = inject(UiService);

  trendClass(trend?: string): string {
    if (trend === 'up')   return 'trend-up';
    if (trend === 'down') return 'trend-down';
    return 'trend-neutral';
  }
}
