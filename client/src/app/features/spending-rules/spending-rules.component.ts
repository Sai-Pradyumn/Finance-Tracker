import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { SpendingRulesService, SpendingRule, CreateSpendingRule } from './spending-rules.service';
import { ToastService } from '../../core/services/toast.service';
import { EXPENSE_CATEGORIES } from '../../shared/types/index';

const BLANK: CreateSpendingRule = {
  name: '', pattern: '', matchField: 'title', isRegex: false,
  action: { categoryId: '', tags: [] }, priority: 0, isActive: true,
};

@Component({
  selector: 'app-spending-rules',
  standalone: true,
  imports: [FormsModule, TitleCasePipe],
  template: `
    <div class="sr-page">

      <!-- Header -->
      <div class="sr-header">
        <div>
          <p class="sr-eyebrow">Automation</p>
          <h1 class="sr-title">Spending Rules</h1>
          <p class="sr-sub">Auto-categorize expenses as you type — rules apply in priority order.</p>
        </div>
        <button class="btn-primary" (click)="openCreate()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Rule
        </button>
      </div>

      <!-- Test bar -->
      <div class="sr-test-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);flex-shrink:0;">
          <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18"/>
        </svg>
        <input class="sr-test-input" type="text" placeholder="Test rules — type an expense title…"
          [(ngModel)]="testText" (ngModelChange)="onTest($event)" />
        @if (testResult()) {
          <span class="sr-test-match">
            Matched: <strong>{{ testResult()!.name }}</strong>
            @if (testResult()!.action.categoryId) { → {{ getCategoryName(testResult()!.action.categoryId!) }} }
          </span>
        } @else if (testText.length >= 2) {
          <span class="sr-test-nomatch">No match</span>
        }
      </div>

      <!-- Rules list -->
      @if (isLoading()) {
        <div class="sr-skeleton-list">
          @for (i of [1,2,3]; track i) { <div class="sr-skeleton"></div> }
        </div>
      } @else if (rules().length === 0) {
        <div class="sr-empty">
          <div class="sr-empty__icon">⚡</div>
          <h3 class="sr-empty__title">No rules yet</h3>
          <p class="sr-empty__desc">Create your first rule to automatically categorize expenses when you add them.</p>
          <button class="btn-primary" (click)="openCreate()">Create First Rule</button>
        </div>
      } @else {
        <div class="sr-list">
          @for (rule of rules(); track rule._id; let i = $index) {
            <div class="sr-card" [class.sr-card--inactive]="!rule.isActive">
              <div class="sr-card__left">
                <span class="sr-priority">P{{ rule.priority }}</span>
                <div class="sr-card__info">
                  <div class="sr-card__name">{{ rule.name }}</div>
                  <div class="sr-card__pattern">
                    @if (rule.isRegex) { <span class="sr-badge sr-badge--regex">Regex</span> }
                    <code class="sr-code">{{ rule.pattern }}</code>
                    <span class="sr-match-field">in {{ rule.matchField }}</span>
                  </div>
                  <div class="sr-card__action">
                    @if (rule.action.categoryId) {
                      <span class="sr-action-item">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                        {{ getCategoryName(rule.action.categoryId) }}
                      </span>
                    }
                    @for (tag of (rule.action.tags ?? []); track tag) {
                      <span class="sr-tag">#{{ tag }}</span>
                    }
                  </div>
                </div>
              </div>
              <div class="sr-card__right">
                <button class="sr-toggle" [class.sr-toggle--on]="rule.isActive"
                  (click)="toggleActive(rule)" [title]="rule.isActive ? 'Disable rule' : 'Enable rule'">
                  {{ rule.isActive ? 'ON' : 'OFF' }}
                </button>
                <button class="sr-icon-btn" (click)="openEdit(rule)" title="Edit">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </button>
                <button class="sr-icon-btn sr-icon-btn--danger" (click)="remove(rule)" title="Delete">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                    <path d="M10 11v6"/><path d="M14 11v6"/>
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Modal -->
      @if (showModal()) {
        <div class="sr-modal-bg" (click)="closeModal()">
          <div class="sr-modal" (click)="$event.stopPropagation()">
            <h2 class="sr-modal__title">{{ editingId() ? 'Edit Rule' : 'New Rule' }}</h2>

            <div class="sr-form-grid">
              <div class="sr-field">
                <label class="sr-label">Rule name *</label>
                <input class="sr-input" type="text" placeholder="e.g. Netflix → Streaming" [(ngModel)]="form.name" />
              </div>

              <div class="sr-field">
                <label class="sr-label">Match pattern *</label>
                <input class="sr-input" type="text" placeholder="e.g. netflix" [(ngModel)]="form.pattern" />
              </div>

              <div class="sr-field">
                <label class="sr-label">Match in</label>
                <select class="sr-select" [(ngModel)]="form.matchField">
                  <option value="title">Title only</option>
                  <option value="notes">Notes only</option>
                  <option value="both">Title & Notes</option>
                </select>
              </div>

              <div class="sr-field">
                <label class="sr-label">Category</label>
                <select class="sr-select" [(ngModel)]="form.action.categoryId">
                  <option value="">— None —</option>
                  @for (cat of categories; track cat.id) {
                    <option [value]="cat.id">{{ cat.icon }} {{ cat.name }}</option>
                  }
                </select>
              </div>

              <div class="sr-field">
                <label class="sr-label">Add tags (comma-separated)</label>
                <input class="sr-input" type="text" placeholder="e.g. streaming, monthly"
                  [ngModel]="tagsText" (ngModelChange)="tagsText = $event" />
              </div>

              <div class="sr-field">
                <label class="sr-label">Priority (0–100, higher = first)</label>
                <input class="sr-input" type="number" min="0" max="100" [(ngModel)]="form.priority" />
              </div>
            </div>

            <div class="sr-field" style="margin-top:8px;">
              <label class="sr-checkbox-label">
                <input type="checkbox" [(ngModel)]="form.isRegex" />
                Pattern is a regex (advanced)
              </label>
            </div>

            <div class="sr-modal__actions">
              <button class="btn-secondary" (click)="closeModal()">Cancel</button>
              <button class="btn-primary" [disabled]="!form.name || !form.pattern" (click)="save()">
                @if (isSaving()) { Saving… } @else { {{ editingId() ? 'Update' : 'Create' }} Rule }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .sr-page { padding: 24px 28px; max-width: 900px; margin: 0 auto; }
    .sr-eyebrow { font-size: 0.75rem; font-weight: 600; color: #FF5C5C; letter-spacing: 0.07em; text-transform: uppercase; margin: 0 0 4px; }
    .sr-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; color: var(--color-text-primary); letter-spacing: -0.03em; margin: 0 0 6px; }
    .sr-sub { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }
    .sr-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 20px; }

    .btn-primary {
      display: flex; align-items: center; gap: 7px;
      padding: 9px 16px; border-radius: 10px;
      background: linear-gradient(135deg, #FF5C5C, #e03a3a);
      color: #fff; font-size: 0.875rem; font-weight: 600;
      border: none; cursor: pointer;
      box-shadow: 0 4px 14px rgba(255,92,92,0.35);
      transition: all 0.15s;
    }
    .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(255,92,92,0.45); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
    .btn-secondary {
      padding: 9px 16px; border-radius: 10px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-secondary);
      font-size: 0.875rem; font-weight: 600;
      cursor: pointer; transition: all 0.15s;
    }
    .btn-secondary:hover { border-color: var(--color-text-muted); }

    /* Test bar */
    .sr-test-bar {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 14px; border-radius: 12px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface);
      margin-bottom: 20px;
    }
    .sr-test-input { flex: 1; background: none; border: none; outline: none; font-size: 0.875rem; color: var(--color-text-primary); font-family: 'Inter', sans-serif; }
    .sr-test-input::placeholder { color: var(--color-text-muted); }
    .sr-test-match { font-size: 0.8125rem; font-weight: 500; color: #10b981; flex-shrink: 0; }
    .sr-test-nomatch { font-size: 0.8125rem; color: var(--color-text-muted); flex-shrink: 0; }

    /* Skeleton */
    .sr-skeleton-list { display: flex; flex-direction: column; gap: 10px; }
    .sr-skeleton { height: 72px; border-radius: 12px; background: var(--color-bg-secondary); animation: pulse 1.2s ease infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    /* Empty */
    .sr-empty { display: flex; flex-direction: column; align-items: center; padding: 64px 24px; text-align: center; gap: 10px; }
    .sr-empty__icon { font-size: 2.5rem; }
    .sr-empty__title { font-size: 1.125rem; font-weight: 700; color: var(--color-text-primary); margin: 0; }
    .sr-empty__desc { font-size: 0.875rem; color: var(--color-text-muted); max-width: 340px; line-height: 1.6; margin: 0 0 8px; }

    /* List */
    .sr-list { display: flex; flex-direction: column; gap: 8px; }
    .sr-card {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 14px 16px; border-radius: 14px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface);
      transition: border-color 0.15s, opacity 0.15s;
    }
    .sr-card:hover { border-color: rgba(255,92,92,0.3); }
    .sr-card--inactive { opacity: 0.5; }
    .sr-card__left { display: flex; align-items: flex-start; gap: 12px; flex: 1; min-width: 0; }
    .sr-priority {
      font-size: 0.625rem; font-weight: 800; padding: 3px 6px;
      border-radius: 6px; background: rgba(255,92,92,0.1); color: #FF5C5C;
      flex-shrink: 0; margin-top: 2px;
    }
    .sr-card__info { flex: 1; min-width: 0; }
    .sr-card__name { font-size: 0.9375rem; font-weight: 600; color: var(--color-text-primary); margin-bottom: 4px; }
    .sr-card__pattern { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px; }
    .sr-badge { font-size: 0.5625rem; font-weight: 700; padding: 1px 5px; border-radius: 4px; text-transform: uppercase; }
    .sr-badge--regex { background: rgba(139,92,246,0.12); color: #8b5cf6; }
    .sr-code { font-family: 'Fira Code', 'Courier New', monospace; font-size: 0.8125rem; color: #FF5C5C; background: rgba(255,92,92,0.08); padding: 1px 6px; border-radius: 4px; }
    .sr-match-field { font-size: 0.6875rem; color: var(--color-text-muted); }
    .sr-card__action { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .sr-action-item { display: flex; align-items: center; gap: 4px; font-size: 0.75rem; font-weight: 500; color: #10b981; }
    .sr-tag { font-size: 0.6875rem; font-weight: 600; padding: 1px 6px; border-radius: 4px; background: rgba(99,102,241,0.1); color: #6366f1; }
    .sr-card__right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .sr-toggle {
      font-size: 0.625rem; font-weight: 700; padding: 4px 8px; border-radius: 6px;
      border: none; cursor: pointer; transition: all 0.15s;
      background: var(--color-bg-secondary); color: var(--color-text-muted);
    }
    .sr-toggle--on { background: rgba(16,185,129,0.12); color: #10b981; }
    .sr-icon-btn {
      width: 30px; height: 30px; border-radius: 8px; border: none;
      background: none; cursor: pointer; color: var(--color-text-muted);
      display: flex; align-items: center; justify-content: center;
      transition: background 0.12s, color 0.12s;
    }
    .sr-icon-btn:hover { background: var(--color-bg-secondary); color: var(--color-text-primary); }
    .sr-icon-btn--danger:hover { background: rgba(239,68,68,0.08); color: #EF4444; }

    /* Modal */
    .sr-modal-bg {
      position: fixed; inset: 0; background: rgba(0,0,0,0.55);
      display: flex; align-items: center; justify-content: center;
      z-index: 9999; backdrop-filter: blur(3px);
    }
    .sr-modal {
      width: 520px; max-width: 94vw; max-height: 90vh; overflow-y: auto;
      background: var(--color-surface); border-radius: 18px;
      border: 1.5px solid var(--color-border);
      box-shadow: 0 24px 64px rgba(0,0,0,0.2);
      padding: 24px;
    }
    .sr-modal__title { font-family: 'Syne', sans-serif; font-size: 1.25rem; font-weight: 700; color: var(--color-text-primary); margin: 0 0 20px; }
    .sr-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .sr-field { display: flex; flex-direction: column; gap: 5px; }
    .sr-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); }
    .sr-input, .sr-select {
      padding: 9px 12px; border-radius: 9px; font-size: 0.875rem;
      border: 1.5px solid var(--color-border); background: var(--color-bg);
      color: var(--color-text-primary); font-family: 'Inter', sans-serif;
      outline: none; transition: border-color 0.15s;
    }
    .sr-input:focus, .sr-select:focus { border-color: #FF5C5C; }
    .sr-checkbox-label { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; color: var(--color-text-secondary); cursor: pointer; }
    .sr-modal__actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--color-border); }
  `],
})
export class SpendingRulesComponent implements OnInit {
  private readonly svc = inject(SpendingRulesService);
  private readonly toast = inject(ToastService);

  readonly rules     = signal<SpendingRule[]>([]);
  readonly isLoading = signal(true);
  readonly showModal = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly isSaving  = signal(false);
  readonly testResult = signal<SpendingRule | null>(null);

  readonly categories = EXPENSE_CATEGORIES;
  testText = '';
  tagsText = '';
  form: CreateSpendingRule = { ...BLANK, action: { categoryId: '', tags: [] } };

  ngOnInit(): void { this.load(); }

  private load(): void {
    this.svc.getAll().subscribe({
      next: r => { this.rules.set(r); this.isLoading.set(false); },
      error: () => this.isLoading.set(false),
    });
  }

  onTest(text: string): void {
    if (text.length < 2) { this.testResult.set(null); return; }
    const match = this.svc.applyRules(text, '', this.rules());
    this.testResult.set(match);
  }

  openCreate(): void {
    this.form = { ...BLANK, action: { categoryId: '', tags: [] } };
    this.tagsText = '';
    this.editingId.set(null);
    this.showModal.set(true);
  }

  openEdit(rule: SpendingRule): void {
    this.form = {
      name: rule.name, pattern: rule.pattern, matchField: rule.matchField,
      isRegex: rule.isRegex, priority: rule.priority, isActive: rule.isActive,
      action: { categoryId: rule.action.categoryId ?? '', tags: [...(rule.action.tags ?? [])] },
    };
    this.tagsText = (rule.action.tags ?? []).join(', ');
    this.editingId.set(rule._id);
    this.showModal.set(true);
  }

  closeModal(): void { this.showModal.set(false); }

  save(): void {
    const tags = this.tagsText.split(',').map(t => t.trim()).filter(Boolean);
    const payload: CreateSpendingRule = { ...this.form, action: { ...this.form.action, tags } };
    this.isSaving.set(true);
    const id = this.editingId();
    const req$ = id ? this.svc.update(id, payload) : this.svc.create(payload);
    req$.subscribe({
      next: rule => {
        if (id) this.rules.update(rs => rs.map(r => r._id === id ? rule : r));
        else     this.rules.update(rs => [rule, ...rs]);
        this.isSaving.set(false);
        this.closeModal();
        this.toast.success(id ? 'Rule updated' : 'Rule created');
      },
      error: () => { this.isSaving.set(false); this.toast.error('Failed to save rule'); },
    });
  }

  toggleActive(rule: SpendingRule): void {
    this.svc.update(rule._id, { isActive: !rule.isActive }).subscribe({
      next: updated => this.rules.update(rs => rs.map(r => r._id === updated._id ? updated : r)),
    });
  }

  remove(rule: SpendingRule): void {
    if (!confirm(`Delete rule "${rule.name}"?`)) return;
    this.svc.delete(rule._id).subscribe({
      next: () => {
        this.rules.update(rs => rs.filter(r => r._id !== rule._id));
        this.toast.success('Rule deleted');
      },
    });
  }

  getCategoryName(id: string): string {
    return EXPENSE_CATEGORIES.find(c => c.id === id)?.name ?? id;
  }
}
