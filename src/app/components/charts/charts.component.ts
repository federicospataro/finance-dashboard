import {
  AfterViewInit,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  runInInjectionContext,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import { AppStateService } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';
import { MonthlyData } from '../../models/transaction.model';
import { parseLocalDate, shortDateLabel } from '../../utils/date.utils';


Chart.register(...registerables);

/** Chart.js color tokens based on current theme */
interface ChartTheme {
  gridColor:      string;
  tickColor:      string;
  legendColor:    string;
  tooltipBg:      string;
  tooltipBorder:  string;
  tooltipTitle:   string;
  tooltipBody:    string;
}

function buildTheme(isDark: boolean): ChartTheme {
  return isDark
    ? {
        gridColor:     'rgba(255,255,255,0.05)',
        tickColor:     '#94a3b8',
        legendColor:   '#94a3b8',
        tooltipBg:     '#161f30',
        tooltipBorder: 'rgba(255,255,255,0.08)',
        tooltipTitle:  '#f1f5f9',
        tooltipBody:   '#94a3b8',
      }
    : {
        gridColor:     'rgba(0,0,0,0.07)',
        tickColor:     '#64748b',
        legendColor:   '#475569',
        tooltipBg:     '#ffffff',
        tooltipBorder: 'rgba(0,0,0,0.12)',
        tooltipTitle:  '#0f172a',
        tooltipBody:   '#475569',
      };
}

@Component({
  selector: 'app-charts',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="charts-section">
      <div class="section-header">
        <div>
          <h2>📊 {{ ui.t('charts.title') }}</h2>
          <p class="section-subtitle">{{ ui.t('charts.subtitle') }}</p>
        </div>
      </div>

      <div class="charts-grid">
        <div class="chart-card card animate-fade-up">
          <h3 class="chart-title">{{ ui.t('chart.income_expenses') }}</h3>
          <p class="chart-subtitle">{{ ui.t('chart.income_expenses_sub') }}</p>
          <div class="chart-wrap"><canvas #lineCanvas></canvas></div>
        </div>

        <div class="chart-card card animate-fade-up" style="animation-delay:0.08s">
          <h3 class="chart-title">{{ ui.t('chart.cumulative') }}</h3>
          <p class="chart-subtitle">{{ ui.t('chart.cumulative_sub') }}</p>
          <div class="chart-wrap"><canvas #areaCanvas></canvas></div>
        </div>

        <div class="chart-card card animate-fade-up" style="animation-delay:0.16s">
          <h3 class="chart-title">{{ ui.t('chart.by_category') }}</h3>
          <p class="chart-subtitle">{{ ui.t('chart.by_category_sub') }}</p>
          <div class="chart-wrap chart-wrap--doughnut"><canvas #pieCanvas></canvas></div>
        </div>

        <div class="chart-card card animate-fade-up" style="animation-delay:0.24s">
          <h3 class="chart-title">{{ ui.t('chart.monthly_net') }}</h3>
          <p class="chart-subtitle">{{ ui.t('chart.monthly_net_sub') }}</p>
          <div class="chart-wrap"><canvas #barCanvas></canvas></div>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .charts-section { margin-bottom: 32px; }

    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
      @media (max-width: 900px) { grid-template-columns: 1fr; }
    }

    .chart-card    { padding: 24px; }
    .chart-title   { font-size: 15px; font-weight: 700; margin-bottom: 4px; }
    .chart-subtitle { font-size: 12px; color: var(--text-muted); margin-bottom: 20px; }

    .chart-wrap {
      position: relative;
      height: 260px;
      canvas { max-width: 100%; }
    }
    .chart-wrap--doughnut {
      height: 290px;
      display: flex; align-items: center; justify-content: center;
    }
  `],
})
export class ChartsComponent implements AfterViewInit, OnDestroy {
  @ViewChild('lineCanvas') lineCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('areaCanvas') areaCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('pieCanvas')  pieCanvas!:  ElementRef<HTMLCanvasElement>;
  @ViewChild('barCanvas')  barCanvas!:  ElementRef<HTMLCanvasElement>;

  private readonly state    = inject(AppStateService);
  readonly ui               = inject(UiService);   // public: used in template
  private readonly injector = inject(Injector);

  private lineChart?: Chart;
  private areaChart?: Chart;
  private pieChart?:  Chart;
  private barChart?:  Chart;

  ngAfterViewInit(): void {
    this.buildAll();

    runInInjectionContext(this.injector, () => {
      // Re-render on data OR language changes
      effect(() => {
        const monthly = this.state.monthlyStats();
        const cumul   = this.state.cumulativeBalance();
        const cats    = this.state.categoryStats();
        untracked(() => this.updateData(monthly, cumul, cats));
      });

      // Rebuild charts when theme changes (colors are baked into Chart.js config)
      effect(() => {
        const dark = this.ui.isDark();
        untracked(() => this.rebuildForTheme(dark));
      });

      // Update dataset labels when language changes
      effect(() => {
        const income   = this.ui.t('chart.income');
        const expenses = this.ui.t('chart.expenses');
        const balance  = this.ui.t('chart.balance');
        const net      = this.ui.t('chart.net');
        untracked(() => this.updateLabels(income, expenses, balance, net));
      });
    });
  }

  ngOnDestroy(): void {
    this.destroyAll();
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  private buildAll(): void {
    const theme   = buildTheme(this.ui.isDark());
    const monthly = this.state.monthlyStats();
    const cumul   = this.state.cumulativeBalance();
    const cats    = this.state.categoryStats();

    this.lineChart = this.buildLine(monthly, theme);
    this.areaChart = this.buildArea(cumul, theme);
    this.pieChart  = this.buildPie(cats, theme);
    this.barChart  = this.buildBar(monthly, theme);
  }

  private buildLine(monthly: MonthlyData[], th: ChartTheme): Chart {
    return new Chart(this.lineCanvas.nativeElement, {
      type: 'line',
      data: {
        labels:   monthly.map((m) => m.label),
        datasets: [
          {
            label:           this.ui.t('chart.income'),
            data:            monthly.map((m) => m.income),
            borderColor:     '#10b981',
            backgroundColor: 'rgba(16,185,129,0.12)',
            borderWidth: 2, pointBackgroundColor: '#10b981',
            pointRadius: 4, tension: 0.4, fill: false,
          },
          {
            label:           this.ui.t('chart.expenses'),
            data:            monthly.map((m) => Math.abs(m.expenses)),
            borderColor:     '#f43f5e',
            backgroundColor: 'rgba(244,63,94,0.12)',
            borderWidth: 2, pointBackgroundColor: '#f43f5e',
            pointRadius: 4, tension: 0.4, fill: false,
          },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: this.legendOpts(th), tooltip: this.tooltipOpts(th) },
        scales:  this.scaleOpts(th),
      },
    });
  }

  private buildArea(cumul: { date: string; balance: number }[], th: ChartTheme): Chart {
    const step    = Math.max(1, Math.floor(cumul.length / 60));
    const sampled = cumul.filter((_, i) => i % step === 0 || i === cumul.length - 1);
    return new Chart(this.areaCanvas.nativeElement, {
      type: 'line',
      data: {
        labels:   sampled.map((d) => this.formatDay(d.date)),
        datasets: [{
          label:           this.ui.t('chart.balance'),
          data:            sampled.map((d) => d.balance),
          borderColor:     '#6366f1',
          backgroundColor: 'rgba(99,102,241,0.15)',
          borderWidth: 2, pointRadius: 0, tension: 0.4, fill: true,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: this.legendOpts(th), tooltip: this.tooltipOpts(th) },
        scales: {
          x: { ...this.scaleOpts(th).x, ticks: { ...(this.scaleOpts(th).x as {ticks: object}).ticks, maxTicksLimit: 8, maxRotation: 0, autoSkip: true } },
          y: this.scaleOpts(th).y,
        },
      },
    });
  }

  /** YYYY-MM-DD → short localised label */
  private formatDay(iso: string): string {
    const d = parseLocalDate(iso);
    return d ? shortDateLabel(d, this.ui.lang()) : iso;
  }

  private buildPie(cats: { category: string; amount: number; color: string }[], th: ChartTheme): Chart {
    const top = cats.slice(0, 10);
    return new Chart(this.pieCanvas.nativeElement, {
      type: 'doughnut',
      data: {
        labels:   top.map((c) => c.category),
        datasets: [{
          data:            top.map((c) => c.amount),
          backgroundColor: top.map((c) => c.color),
          borderColor:     top.map((c) => c.color + '33'),
          borderWidth: 1, hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '65%',
        plugins: {
          legend: {
            position: 'right',
            labels: { color: th.legendColor, font: { family: 'Inter', size: 11 }, boxWidth: 12, padding: 12 },
          },
          tooltip: {
            ...this.tooltipOpts(th),
            callbacks: {
              label: (ctx) => ` €${Number(ctx.parsed).toLocaleString('it-IT', { minimumFractionDigits: 2 })}`,
            },
          },
        },
      },
    });
  }

  private buildBar(monthly: MonthlyData[], th: ChartTheme): Chart {
    return new Chart(this.barCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels:   monthly.map((m) => m.label),
        datasets: [{
          label:           this.ui.t('chart.net'),
          data:            monthly.map((m) => m.net),
          backgroundColor: monthly.map((m) => m.net >= 0 ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.75)'),
          borderColor:     monthly.map((m) => m.net >= 0 ? '#10b981' : '#f43f5e'),
          borderWidth: 1, borderRadius: 4,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: this.legendOpts(th), tooltip: this.tooltipOpts(th) },
        scales: this.scaleOpts(th),
      },
    });
  }

  // ── Theme-aware helpers ───────────────────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private legendOpts(th: ChartTheme): any {
    return { labels: { color: th.legendColor, font: { family: 'Inter', size: 12 } } };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private tooltipOpts(th: ChartTheme): any {
    return {
      backgroundColor: th.tooltipBg,
      borderColor:     th.tooltipBorder,
      borderWidth:     1,
      titleColor:      th.tooltipTitle,
      bodyColor:       th.tooltipBody,
      padding:         12,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private scaleOpts(th: ChartTheme): any {
    const ticks = {
      color: th.tickColor,
      font: { family: 'Inter', size: 11 },
      maxTicksLimit: 12,
      autoSkip: true,
      maxRotation: 0,
    };
    const grid  = { color: th.gridColor };
    return {
      x: { ticks, grid },
      y: {
        ticks: {
          ...ticks,
          callback: (v: unknown) =>
            `€${Number(v).toLocaleString('it-IT', { maximumFractionDigits: 0 })}`,
        },
        grid,
      },
    };
  }

  // ── Reactive updates ──────────────────────────────────────────────────────

  private updateData(
    monthly: MonthlyData[],
    cumul:   { date: string; balance: number }[],
    cats:    { category: string; amount: number; color: string }[]
  ): void {
    // Line
    if (this.lineChart) {
      this.lineChart.data.labels          = monthly.map((m) => m.label);
      this.lineChart.data.datasets[0].data = monthly.map((m) => m.income);
      this.lineChart.data.datasets[1].data = monthly.map((m) => Math.abs(m.expenses));
      this.lineChart.update('none');
    }
    // Area
    if (this.areaChart) {
      const step    = Math.max(1, Math.floor(cumul.length / 60));
      const sampled = cumul.filter((_, i) => i % step === 0 || i === cumul.length - 1);
      this.areaChart.data.labels          = sampled.map((d) => this.formatDay(d.date));
      this.areaChart.data.datasets[0].data = sampled.map((d) => d.balance);
      this.areaChart.update('none');
    }
    // Pie
    if (this.pieChart) {
      const top = cats.slice(0, 10);
      this.pieChart.data.labels          = top.map((c) => c.category);
      this.pieChart.data.datasets[0].data = top.map((c) => c.amount);
      (this.pieChart.data.datasets[0] as unknown as { backgroundColor: string[] })
        .backgroundColor = top.map((c) => c.color);
      this.pieChart.update('none');
    }
    // Bar
    if (this.barChart) {
      this.barChart.data.labels          = monthly.map((m) => m.label);
      this.barChart.data.datasets[0].data = monthly.map((m) => m.net);
      (this.barChart.data.datasets[0] as unknown as { backgroundColor: string[] })
        .backgroundColor = monthly.map((m) =>
          m.net >= 0 ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.75)'
        );
      this.barChart.update('none');
    }
  }

  /** Update dataset labels when language changes */
  private updateLabels(income: string, expenses: string, balance: string, net: string): void {
    if (this.lineChart) {
      this.lineChart.data.datasets[0].label = income;
      this.lineChart.data.datasets[1].label = expenses;
      this.lineChart.update('none');
    }
    if (this.areaChart) {
      this.areaChart.data.datasets[0].label = balance;
      this.areaChart.update('none');
    }
    if (this.barChart) {
      this.barChart.data.datasets[0].label = net;
      this.barChart.update('none');
    }
  }

  /** Destroy and rebuild all charts with new theme colors */
  private rebuildForTheme(dark: boolean): void {
    if (!this.lineCanvas) return; // not yet rendered
    this.destroyAll();
    // Re-build with updated theme
    const theme   = buildTheme(dark);
    const monthly = this.state.monthlyStats();
    const cumul   = this.state.cumulativeBalance();
    const cats    = this.state.categoryStats();
    this.lineChart = this.buildLine(monthly, theme);
    this.areaChart = this.buildArea(cumul, theme);
    this.pieChart  = this.buildPie(cats, theme);
    this.barChart  = this.buildBar(monthly, theme);
  }

  private destroyAll(): void {
    [this.lineChart, this.areaChart, this.pieChart, this.barChart]
      .forEach((c) => c?.destroy());
    this.lineChart = this.areaChart = this.pieChart = this.barChart = undefined;
  }
}
