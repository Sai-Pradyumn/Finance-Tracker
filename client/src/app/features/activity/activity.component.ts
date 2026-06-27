import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { NgStyle } from '@angular/common';
import { Router } from '@angular/router';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { ToastService } from '../../core/services/toast.service';
import { ActivityService, ActivityLog } from './activity.service';

type ActivityFilter = 'all' | 'expense' | 'income' | 'transfer' | 'goal' | 'budget';
type ActivityEventType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'goal_progress'
  | 'budget_alert'
  | 'subscription';

interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  entityType: string;
  entityId: string;
  rawTitle: string;
  title: string;
  subtitle: string;
  amount: number;
  amountSign: '+' | '-' | '';
  date: Date;
  icon: string;
}

interface DateGroup {
  label: string;
  date: Date;
  events: ActivityEvent[];
}

const EVENT_CONFIG: Record<
  ActivityEventType,
  { icon: string; dotColor: string; badgeClass: string }
> = {
  expense:      { icon: '💸', dotColor: '#EF4444', badgeClass: 'badge-red'    },
  income:       { icon: '💰', dotColor: '#10B981', badgeClass: 'badge-green'  },
  transfer:     { icon: '🔄', dotColor: '#3B82F6', badgeClass: 'badge-blue'   },
  goal_progress:{ icon: '🎯', dotColor: '#8B5CF6', badgeClass: 'badge-blue'   },
  budget_alert: { icon: '⚠️', dotColor: '#F97316', badgeClass: 'badge-yellow' },
  subscription: { icon: '📱', dotColor: '#EC4899', badgeClass: 'badge-red'    },
};

@Component({
  selector: 'app-activity',
  standalone: true,
  imports: [NgStyle, SkeletonComponent, CurrencyFormatPipe, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color:#FF5C5C;">Timeline</span>
          <h1 class="ft-page-title">Activity</h1>
          <p style="font-size:0.875rem;color:var(--color-text-muted);margin-top:0.25rem;">Your financial story</p>
        </div>
        <!-- Event count badge -->
        @if (!isLoading()) {
          <div class="flex-shrink-0 flex flex-col items-end gap-1 mt-1">
            <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.04em; line-height: 1;">
              {{ total() }}
            </span>
            <span style="font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.07em;">
              events
            </span>
          </div>
        }
      </div>

      <!-- ── Filter Pills ── -->
      <div class="flex gap-2 flex-wrap">
        @for (f of filters; track f.value) {
          <button
            class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-150"
            [style.background]="activeFilter() === f.value ? '#FF5C5C' : 'var(--color-surface)'"
            [style.color]="activeFilter() === f.value ? '#fff' : 'var(--color-text-secondary)'"
            [style.border]="activeFilter() === f.value ? '1px solid #FF5C5C' : '1px solid var(--color-border)'"
            (click)="setFilter(f.value)">
            {{ f.icon }} {{ f.label }}
          </button>
        }
      </div>

      @if (isLoading()) {
        <!-- ── Loading Skeleton ── -->
        <div class="space-y-8">
          @for (g of [1,2,3]; track g) {
            <div>
              <div class="h-5 w-24 shimmer rounded-lg mb-4 animate-pulse"></div>
              <div class="space-y-3">
                @for (i of [1,2,3]; track i) {
                  <div class="flex gap-4">
                    <div class="flex flex-col items-center flex-shrink-0" style="width: 32px;">
                      <div class="w-3 h-3 rounded-full shimmer animate-pulse"></div>
                      <div class="w-0.5 flex-1 mt-1 shimmer animate-pulse" style="min-height: 40px;"></div>
                    </div>
                    <app-skeleton variant="card" />
                  </div>
                }
              </div>
            </div>
          }
        </div>
      } @else if (visibleGroups().length === 0) {
        <!-- ── Empty State ── -->
        <div class="ft-card flex flex-col items-center justify-center py-16 text-center">
          <div class="text-5xl mb-4">📭</div>
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); margin-bottom: 8px;">
            No Activity Found
          </h3>
          <p class="text-sm" style="color: var(--color-text-muted); max-width: 300px;">
            {{ activeFilter() === 'all' ? 'Start tracking your finances — every transaction tells a story.' : 'No ' + activeFilter() + ' events yet. Try a different filter.' }}
          </p>
        </div>
      } @else {
        <!-- ── Timeline ── -->
        <div class="space-y-8">
          @for (group of visibleGroups(); track group.label; let isLastGroup = $last) {

            <!-- Date Group -->
            <div>
              <!-- Date Header -->
              <div class="flex items-center gap-3 mb-4">
                <span class="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full flex-shrink-0"
                  style="background: rgba(255,92,92,0.08); color: #FF5C5C; border: 1px solid rgba(255,92,92,0.2); letter-spacing: 0.1em;">
                  {{ group.label }}
                </span>
                <div class="flex-1 h-px" style="background: var(--color-border);"></div>
                <span class="text-xs font-semibold flex-shrink-0" style="color: var(--color-text-muted);">
                  {{ group.events.length }} event{{ group.events.length !== 1 ? 's' : '' }}
                </span>
              </div>

              <!-- Events in group -->
              <div class="relative">
                <!-- Vertical timeline line -->
                <div class="absolute left-4 top-0 bottom-0 w-px"
                  style="background: linear-gradient(180deg, var(--color-border) 0%, transparent 100%);"></div>

                <div class="space-y-3">
                  @for (event of group.events; track event.id; let isLastEvent = $last) {
                    <div class="flex gap-4 group">

                      <!-- Timeline Dot + Line -->
                      <div class="flex flex-col items-center flex-shrink-0" style="width: 32px;">
                        <div class="relative z-10 w-3 h-3 rounded-full border-2 border-white flex-shrink-0 mt-3.5 transition-transform duration-200 group-hover:scale-150"
                          [ngStyle]="{ background: eventConfig(event.type).dotColor, 'border-color': 'var(--color-surface)', 'box-shadow': '0 0 0 3px ' + eventConfig(event.type).dotColor + '25' }">
                        </div>
                      </div>

                      <!-- Event Card -->
                      <div class="flex-1 ft-card transition-all duration-200 cursor-pointer"
                        style="padding: 0.875rem 1rem;"
                        ftClickable (click)="openEntity(event)"
                        [ftTip]="'Open in ' + cap(event.entityType)"
                        [attr.aria-label]="'Open in ' + cap(event.entityType) + ': ' + event.title"
                        onmouseenter="this.style.transform='translateX(4px)'; this.style.borderColor='rgba(255,92,92,0.25)'"
                        onmouseleave="this.style.transform='translateX(0)'; this.style.borderColor='var(--color-border)'">

                        <div class="flex items-start gap-3">

                          <!-- Icon -->
                          <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 transition-transform duration-200 group-hover:scale-105"
                            [ngStyle]="{ background: eventConfig(event.type).dotColor + '15' }">
                            {{ event.icon }}
                          </div>

                          <!-- Content -->
                          <div class="flex-1 min-w-0">
                            <div class="flex items-start justify-between gap-2">
                              <div class="min-w-0">
                                <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary); letter-spacing: -0.01em;">
                                  {{ event.title }}
                                </div>
                                <div class="text-xs font-medium mt-0.5 truncate" style="color: var(--color-text-muted);">
                                  {{ event.subtitle }}
                                </div>
                              </div>

                              <!-- Amount + Badge -->
                              <div class="flex flex-col items-end gap-1.5 flex-shrink-0">
                                <div class="font-bold tabular text-sm"
                                  style="font-family: 'JetBrains Mono', monospace;"
                                  [style.color]="event.type === 'income' ? '#10B981' : event.type === 'transfer' ? '#3B82F6' : '#EF4444'">
                                  {{ event.amountSign }}{{ event.amount | currencyFormat }}
                                </div>
                                <span class="badge text-[10px]" [class]="eventConfig(event.type).badgeClass">
                                  {{ event.type.replace('_', ' ') }}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                    </div>
                  }
                </div>
              </div>
            </div>

          }
        </div>

        <!-- ── Load More ── -->
        @if (canLoadMore()) {
          <div class="flex justify-center pt-2 pb-4">
            <button class="btn btn-ghost flex items-center gap-2 transition-all duration-200"
              [class.opacity-50]="isLoadingMore()"
              [disabled]="isLoadingMore()"
              (click)="loadMore()">
              @if (isLoadingMore()) {
                <svg class="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/>
                  <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/>
                  <line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/>
                  <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/>
                </svg>
                Loading more...
              } @else {
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>
                </svg>
                Load More ({{ remainingCount() }} more)
              }
            </button>
          </div>
        }
      }

    </div>
  `,
})
export class ActivityComponent implements OnInit {
  private readonly activityService = inject(ActivityService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly isLoading = signal(true);
  readonly isLoadingMore = signal(false);
  readonly activeFilter = signal<ActivityFilter>('all');
  readonly allEvents = signal<ActivityEvent[]>([]);
  readonly total = signal(0);
  private page = 1;
  private readonly pageSize = 20;

  readonly filters: { value: ActivityFilter; label: string; icon: string }[] = [
    { value: 'all',      label: 'All',       icon: '🌐' },
    { value: 'expense',  label: 'Expenses',  icon: '💸' },
    { value: 'income',   label: 'Income',    icon: '💰' },
    { value: 'transfer', label: 'Transfers', icon: '🔄' },
    { value: 'goal',     label: 'Goals',     icon: '🎯' },
    { value: 'budget',   label: 'Budgets',   icon: '⚠️' },
  ];

  // Server already filters/paginates, so the loaded set is what we render.
  readonly filteredEvents = computed(() => this.allEvents());
  readonly visibleEvents = computed(() => this.allEvents());
  readonly canLoadMore = computed(() => this.allEvents().length < this.total());
  readonly remainingCount = computed(() => Math.max(0, this.total() - this.allEvents().length));

  readonly visibleGroups = computed((): DateGroup[] => {
    const grouped = new Map<string, ActivityEvent[]>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    for (const event of this.visibleEvents()) {
      const d = new Date(event.date);
      d.setHours(0, 0, 0, 0);
      let label: string;
      if (d.getTime() === today.getTime()) {
        label = 'Today';
      } else if (d.getTime() === yesterday.getTime()) {
        label = 'Yesterday';
      } else {
        label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
      }
      if (!grouped.has(label)) grouped.set(label, []);
      grouped.get(label)!.push(event);
    }

    return Array.from(grouped.entries()).map(([label, events]) => ({
      label,
      date: events[0].date,
      events,
    }));
  });

  ngOnInit(): void {
    this.reload();
  }

  setFilter(filter: ActivityFilter): void {
    if (filter === this.activeFilter()) return;
    this.activeFilter.set(filter);
    this.reload();
  }

  loadMore(): void {
    if (this.isLoadingMore() || !this.canLoadMore()) return;
    this.isLoadingMore.set(true);
    this.page += 1;
    this.fetch(false);
  }

  eventConfig(type: ActivityEventType): { icon: string; dotColor: string; badgeClass: string } {
    return EVENT_CONFIG[type] ?? EVENT_CONFIG.expense;
  }

  /** Cross-link an audit entry to the workspace of the entity it touched. */
  openEntity(event: ActivityEvent): void {
    const routeMap: Record<string, string> = {
      expense: '/expenses', income: '/income', transfer: '/transfers', goal: '/goals', budget: '/budgets',
    };
    const route = routeMap[event.entityType] ?? '/expenses';
    this.router.navigate([route], { queryParams: { q: event.rawTitle } });
  }

  cap(s: string): string { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  private reload(): void {
    this.page = 1;
    this.isLoading.set(true);
    this.fetch(true);
  }

  private fetch(reset: boolean): void {
    const filter = this.activeFilter();
    const entityType = filter === 'all' ? undefined : filter;
    this.activityService.list({ page: this.page, limit: this.pageSize, entityType }).subscribe({
      next: (res) => {
        const mapped = res.items.map(e => this.toEvent(e));
        this.allEvents.update(cur => (reset ? mapped : [...cur, ...mapped]));
        this.total.set(res.pagination.total);
        this.isLoading.set(false);
        this.isLoadingMore.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.isLoadingMore.set(false);
        this.toast.error('Failed to load activity feed');
      },
    });
  }

  private toEvent(log: ActivityLog): ActivityEvent {
    const typeMap: Record<string, ActivityEventType> = {
      expense: 'expense', income: 'income', transfer: 'transfer', goal: 'goal_progress', budget: 'budget_alert',
    };
    const type = typeMap[log.entityType] ?? 'expense';
    const verb = log.action === 'created' ? 'Added' : log.action === 'updated' ? 'Updated' : 'Removed';
    const sign: '+' | '-' | '' = log.entityType === 'income' ? '+' : log.entityType === 'expense' ? '-' : '';
    return {
      id: log._id,
      type,
      entityType: log.entityType,
      entityId: log.entityId,
      rawTitle: log.title,
      title: `${verb} ${log.title}`,
      subtitle: `${this.cap(log.entityType)} · ${log.action}`,
      amount: log.amount ?? 0,
      amountSign: sign,
      date: new Date(log.createdAt),
      icon: EVENT_CONFIG[type].icon,
    };
  }
}
