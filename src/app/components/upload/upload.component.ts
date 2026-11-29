import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatementParserService } from '../../services/statement-parser.service';
import { AppStateService } from '../../services/app-state.service';
import { UiService } from '../../services/ui.service';


type UploadState = 'idle' | 'dragging' | 'parsing' | 'error' | 'success';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="upload-wrapper animate-fade-up">

      <!-- Hero -->
      <div class="upload-hero">
        <div class="upload-logo">💳</div>
        <h1>FinanceIQ</h1>
        <p class="upload-subtitle">{{ ui.t('upload.subtitle') }}</p>
      </div>

      <!-- Drop zone -->
      <div
        class="drop-zone"
        [class.dragging]="state() === 'dragging'"
        [class.has-error]="state() === 'error'"
        [class.success]="state() === 'success'"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave()"
        (drop)="onDrop($event)"
        (click)="fileInput.click()"
      >
        <input
          #fileInput
          type="file"
          accept=".csv,.xlsx,.xls,.xlsm"
          style="display:none"
          (change)="onFileSelect($event)"
        />

        @if (state() === 'idle' || state() === 'dragging') {
          <div class="drop-content">
            <div class="drop-icon">{{ state() === 'dragging' ? '📂' : '📤' }}</div>
            <p class="drop-title">
              {{ state() === 'dragging' ? ui.t('upload.release') : ui.t('upload.drop') }}
            </p>
            <p class="drop-hint">{{ ui.t('upload.hint') }}</p>
          </div>
        }

        @if (state() === 'parsing') {
          <div class="drop-content">
            <div class="spinner"></div>
            <p class="drop-title">{{ ui.t('upload.parsing') }}</p>
          </div>
        }

        @if (state() === 'error') {
          <div class="drop-content">
            <div class="drop-icon">❌</div>
            <p class="drop-title">{{ ui.t('upload.error') }}</p>
            <p class="drop-error">{{ errorMsg() }}</p>
            <p class="drop-hint">{{ ui.t('upload.retry') }}</p>
          </div>
        }

        @if (state() === 'success') {
          <div class="drop-content">
            <div class="drop-icon">✅</div>
            <p class="drop-title">{{ successMsg() }}</p>
          </div>
        }
      </div>

      <!-- Feature pills -->
      <div class="feature-pills">
        @for (f of features; track f) {
          <span class="pill">{{ f }}</span>
        }
      </div>
    </div>
  `,
  styles: [`
    .upload-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 40px 24px;
      gap: 32px;
      background: var(--bg-primary);
    }

    .upload-hero {
      text-align: center;

      .upload-logo { font-size: 3.5rem; margin-bottom: 12px; }

      h1 {
        font-size: 2.5rem;
        font-weight: 900;
        background: linear-gradient(135deg, #6366f1 0%, #a78bfa 50%, #38bdf8 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }

      .upload-subtitle {
        color: var(--text-secondary);
        font-size: 1rem;
        margin-top: 6px;
      }
    }

    .drop-zone {
      width: 100%;
      max-width: 520px;
      min-height: 220px;
      background: var(--bg-card);
      border: 2px dashed var(--border-hover);
      border-radius: var(--radius-xl);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all var(--transition);
      box-shadow: var(--shadow-sm);

      &:hover, &.dragging {
        border-color: var(--accent);
        background: var(--bg-card-hover);
        box-shadow: var(--shadow-glow);
      }

      &.has-error { border-color: var(--red); }
      &.success   { border-color: var(--green); }
    }

    .drop-content {
      text-align: center;
      padding: 24px;

      .drop-icon  { font-size: 3rem; margin-bottom: 16px; }
      .drop-title { font-size: 1.125rem; font-weight: 600; margin-bottom: 8px; }
      .drop-hint  { color: var(--text-muted); font-size: 13px; }
      .drop-error { color: var(--red); font-size: 13px; margin: 8px 0; }
    }

    .spinner {
      width: 44px; height: 44px;
      border: 3px solid var(--border);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .feature-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      max-width: 520px;
    }

    .pill {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 100px;
      padding: 6px 14px;
      font-size: 12px;
      color: var(--text-secondary);
      box-shadow: var(--shadow-sm);
    }
  `],
})
export class UploadComponent {
  @Output() uploaded = new EventEmitter<void>();

  private parser  = inject(StatementParserService);
  private appState = inject(AppStateService);
  ui              = inject(UiService);

  state      = signal<UploadState>('idle');
  errorMsg   = signal('');
  successMsg = signal('');

  readonly features = [
    '📊 Grafici & Analisi',
    '🔍 Filtri Avanzati',
    '🏷️ Categorizzazione Auto',
    '💡 Insights',
    '📤 Esportazione JSON',
    '💾 Salvataggio Locale',
  ];

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.state.set('dragging');
  }

  onDragLeave(): void { this.state.set('idle'); }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    const file = e.dataTransfer?.files[0];
    if (file) this.processFile(file); else this.state.set('idle');
  }

  onFileSelect(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (file) this.processFile(file);
    input.value = '';
  }

  private async processFile(file: File): Promise<void> {
    const name = file.name.toLowerCase();
    const supported =
      name.endsWith('.csv') ||
      name.endsWith('.txt') ||
      name.endsWith('.xlsx') ||
      name.endsWith('.xls') ||
      name.endsWith('.xlsm');

    if (!supported) {
      this.state.set('error');
      this.errorMsg.set(this.ui.t('upload.wrong_format'));
      return;
    }

    this.state.set('parsing');

    try {
      const txns = await this.parser.parseFile(file);
      this.appState.loadTransactions(txns);
      this.successMsg.set(`✓ ${txns.length} ${this.ui.t('section.loaded')}`);
      this.state.set('success');
      setTimeout(() => this.uploaded.emit(), 800);
    } catch (err: unknown) {
      this.state.set('error');
      this.errorMsg.set(err instanceof Error ? err.message : 'Errore sconosciuto.');
    }
  }
}
