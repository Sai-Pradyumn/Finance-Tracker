import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { TrashService, TrashItem, TrashItemType, TrashData } from './trash.service';
import { ToastService } from '../../core/services/toast.service';
import { DatePipe, DecimalPipe } from '@angular/common';

const TYPE_META: Record<TrashItemType, { label: string; icon: string; color: string }> = {
  expense:      { label: 'Expense',      icon: '💸', color: '#FF5C5C' },
  income:       { label: 'Income',       icon: '💰', color: '#10B981' },
  budget:       { label: 'Budget',       icon: '📊', color: '#6366F1' },
  goal:         { label: 'Goal',         icon: '🎯', color: '#F59E0B' },
  subscription: { label: 'Subscription', icon: '🔄', color: '#8B5CF6' },
  debt:         { label: 'Debt',         icon: '🏦', color: '#EF4444' },
  networth:     { label: 'Net Worth',    icon: '📈', color: '#3B82F6' },
  transfer:     { label: 'Transfer',     icon: '↔️',  color: '#14B8A6' },
  note:         { label: 'Sticky Note',  icon: '📝', color: '#A78BFA' },
  investment:   { label: 'Investment',   icon: '📈', color: '#10B981' },
};

@Component({
  selector: 'app-trash',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <div class="min-h-screen p-4 sm:p-6" style="background: var(--color-bg);">

      <!-- Header -->
      <div class="max-w-3xl mx-auto">
        <div class="flex items-center justify-between mb-6">
          <div>
            <h1 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.5rem; color: var(--color-text-primary); letter-spacing: -0.03em;">
              🗑️ Trash
            </h1>
            <p style="font-size: 0.8rem; color: var(--color-text-muted); margin-top: 2px;">
              @if (totalCount() > 0) {
                {{ totalCount() }} item{{ totalCount() === 1 ? '' : 's' }} — restore or permanently delete
              } @else {
                Trash is empty
              }
            </p>
          </div>

          @if (totalCount() > 0) {
            <button
              class="px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200"
              style="background: rgba(239,68,68,0.12); color: #EF4444; border: 1px solid rgba(239,68,68,0.25);"
              [disabled]="isLoading()"
              (click)="emptyTrash()">
              Empty Trash
            </button>
          }
        </div>

        <!-- Loading state -->
        @if (isLoading() && !trashData()) {
          <div class="flex items-center justify-center py-20" style="color: var(--color-text-muted);">
            <span class="w-6 h-6 border-2 rounded-full mr-3" style="border-color: var(--color-border); border-top-color: #FF5C5C; animation: spin 0.8s linear infinite;"></span>
            Loading trash…
          </div>
        }

        <!-- Empty state -->
        @if (!isLoading() && totalCount() === 0) {
          <div class="flex flex-col items-center justify-center py-24 gap-4">
            <div class="text-6xl">🧹</div>
            <p style="font-size: 1rem; font-weight: 600; color: var(--color-text-secondary);">Trash is empty</p>
            <p style="font-size: 0.8rem; color: var(--color-text-muted);">Deleted items appear here for 30 days</p>
          </div>
        }

        <!-- Grouped sections -->
        @for (entry of groupedEntries(); track entry.type) {
          <div class="mb-6 rounded-2xl overflow-hidden"
            style="background: var(--color-surface); border: 1px solid var(--color-border);">

            <!-- Section header -->
            <div class="flex items-center gap-2.5 px-4 py-3"
              style="border-bottom: 1px solid var(--color-border); background: var(--color-bg-secondary);">
              <span class="text-lg">{{ typeMeta(entry.type).icon }}</span>
              <span class="text-sm font-bold" style="color: var(--color-text-primary);">{{ typeMeta(entry.type).label }}</span>
              <span class="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full"
                [style.background]="typeMeta(entry.type).color + '18'"
                [style.color]="typeMeta(entry.type).color">
                {{ entry.items.length }}
              </span>
            </div>

            <!-- Items -->
            @for (item of entry.items; track item._id) {
              <div class="flex items-center gap-3 px-4 py-3 transition-colors duration-150"
                style="border-bottom: 1px solid var(--color-border);"
                [style.opacity]="processingIds().has(item._id) ? '0.5' : '1'">

                <div class="flex-1 min-w-0">
                  <p class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">
                    {{ getTitle(item, entry.type) }}
                  </p>
                  <p class="text-xs mt-0.5" style="color: var(--color-text-muted);">
                    Deleted {{ item['deletedAt'] ? (item['deletedAt'] | date:'MMM d, y') : 'recently' }}
                  </p>
                </div>

                @if (getAmount(item)) {
                  <span class="text-sm font-bold font-mono flex-shrink-0" style="color: var(--color-text-secondary);">
                    ₹{{ getAmount(item) | number }}
                  </span>
                }

                <div class="flex items-center gap-2 flex-shrink-0">
                  <button
                    class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
                    style="background: rgba(16,185,129,0.1); color: #10B981; border: 1px solid rgba(16,185,129,0.2);"
                    [disabled]="processingIds().has(item._id)"
                    (click)="restore(entry.type, item._id)">
                    Restore
                  </button>
                  <button
                    class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
                    style="background: rgba(239,68,68,0.08); color: #EF4444; border: 1px solid rgba(239,68,68,0.15);"
                    [disabled]="processingIds().has(item._id)"
                    (click)="permanentDelete(entry.type, item._id)">
                    Delete
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class TrashComponent implements OnInit {
  private readonly trashService = inject(TrashService);
  private readonly toast = inject(ToastService);

  readonly trashData = signal<TrashData | null>(null);
  readonly isLoading = signal(false);
  readonly processingIds = signal<Set<string>>(new Set());

  readonly totalCount = computed(() => this.trashData()?.totalCount ?? 0);

  readonly groupedEntries = computed(() => {
    const data = this.trashData();
    if (!data) return [];
    return (Object.keys(data.grouped) as TrashItemType[]).map(type => ({
      type,
      items: data.grouped[type] ?? [],
    }));
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.trashService.listAll().subscribe({
      next: (data) => { this.trashData.set(data); this.isLoading.set(false); },
      error: () => { this.toast.error('Failed to load trash'); this.isLoading.set(false); },
    });
  }

  restore(type: TrashItemType, id: string): void {
    this.processingIds.update(s => { const n = new Set(s); n.add(id); return n; });
    this.trashService.restore(type, id).subscribe({
      next: () => {
        this.toast.success('Item restored');
        this.removeFromLocal(type, id);
        this.processingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
      },
      error: () => {
        this.toast.error('Failed to restore');
        this.processingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
      },
    });
  }

  permanentDelete(type: TrashItemType, id: string): void {
    this.processingIds.update(s => { const n = new Set(s); n.add(id); return n; });
    this.trashService.permanentDelete(type, id).subscribe({
      next: () => {
        this.toast.success('Permanently deleted');
        this.removeFromLocal(type, id);
        this.processingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
      },
      error: () => {
        this.toast.error('Failed to delete');
        this.processingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
      },
    });
  }

  emptyTrash(): void {
    if (!confirm('Permanently delete all items in trash? This cannot be undone.')) return;
    this.isLoading.set(true);
    this.trashService.emptyTrash().subscribe({
      next: () => {
        this.toast.success('Trash emptied');
        this.trashData.set({ grouped: {}, totalCount: 0 });
        this.isLoading.set(false);
      },
      error: () => { this.toast.error('Failed to empty trash'); this.isLoading.set(false); },
    });
  }

  private removeFromLocal(type: TrashItemType, id: string): void {
    this.trashData.update(data => {
      if (!data) return data;
      const grouped = { ...data.grouped };
      const items = (grouped[type] ?? []).filter(i => i._id !== id);
      if (items.length === 0) {
        delete grouped[type];
      } else {
        grouped[type] = items;
      }
      return { grouped, totalCount: data.totalCount - 1 };
    });
  }

  typeMeta(type: TrashItemType) {
    return TYPE_META[type];
  }

  getTitle(item: TrashItem, type: TrashItemType): string {
    if (type === 'expense' || type === 'income' || type === 'transfer') return String(item['title'] ?? 'Untitled');
    if (type === 'budget') return `Budget — ${String(item['categoryId'] ?? '')}`;
    if (type === 'goal') return String(item['title'] ?? 'Goal');
    if (type === 'subscription') return String(item['name'] ?? 'Subscription');
    if (type === 'debt') return `${String(item['lenderName'] ?? '')} — ${String(item['type'] ?? '')}`;
    if (type === 'networth' || type === 'investment') return String(item['name'] ?? 'Entry');
    if (type === 'note') {
      const raw = String(item['content'] ?? '').replace(/<[^>]*>/g, '').trim();
      return raw.substring(0, 80) || 'Empty note';
    }
    return 'Item';
  }

  getAmount(item: TrashItem): number | null {
    const v = item['amount'] ?? item['emiAmount'] ?? item['principalAmount'] ?? item['principal'] ?? item['value'];
    return typeof v === 'number' ? v : null;
  }
}
