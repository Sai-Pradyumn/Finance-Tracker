import {
  Component, OnInit, inject, signal, computed,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, CategoryExpenseSummary, EXPENSE_CATEGORIES } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

interface ClusterDef {
  id: string;
  label: string;
  icon: string;
  color: string;
  categories: string[];
}

interface ClusterResult {
  id: string;
  label: string;
  icon: string;
  color: string;
  total: number;
  items: { categoryId: string; categoryName: string; total: number; percentage: number }[];
  isCrown: boolean;
  widthPct: number;
}

const CLUSTERS: ClusterDef[] = [
  {
    id: 'mobility',
    label: 'Mobility & Car',
    icon: '🚗',
    color: '#F59E0B',
    categories: ['transport', 'vehicle', 'fuel', 'parking', 'cab', 'flight', 'public_transport'],
  },
  {
    id: 'home',
    label: 'Home & Living',
    icon: '🏠',
    color: '#10B981',
    categories: ['rent', 'utilities', 'household', 'maintenance', 'internet', 'home_maintenance', 'home_loan'],
  },
  {
    id: 'food',
    label: 'Food & Fuel',
    icon: '🍽️',
    color: '#EF4444',
    categories: ['food', 'dining', 'groceries', 'beverages', 'food_dining', 'food_delivery', 'coffee', 'dining_out', 'bar'],
  },
  {
    id: 'social',
    label: 'Social Life',
    icon: '🎉',
    color: '#8B5CF6',
    categories: ['entertainment', 'gifts', 'travel', 'events', 'movies', 'gaming', 'streaming', 'sports', 'hotels', 'festivals', 'wedding', 'travel_activities'],
  },
  {
    id: 'health',
    label: 'Health & Wellness',
    icon: '💚',
    color: '#06B6D4',
    categories: ['health', 'fitness', 'medical', 'pharmacy', 'gym', 'dental', 'mental_health', 'health_insurance'],
  },
  {
    id: 'growth',
    label: 'Growth & Learning',
    icon: '📚',
    color: '#F97316',
    categories: ['education', 'books', 'courses', 'subscriptions', 'tuition', 'office', 'personal_care'],
  },
];

function matchesCluster(categoryId: string, clusterCategories: string[]): boolean {
  const id = categoryId.toLowerCase();
  return clusterCategories.some(keyword => id.includes(keyword) || keyword.includes(id));
}

@Component({
  selector: 'app-depmap',
  standalone: true,
  imports: [DecimalPipe, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Lifestyle Analysis</span>
          <h1 class="ft-page-title">Dependency Map</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">The true loaded cost of your lifestyle clusters — every rupee, mapped to how you live.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="ft-card shimmer" style="height: 160px;"></div>
          }
        </div>
      } @else {

        <!-- ── Total Lifestyle Cost Bar ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-4">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-text-muted);">
                Total Lifestyle Cost This Month
              </p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 2rem; color: var(--color-text-primary); letter-spacing: -0.02em; margin-top: 4px;">
                {{ totalLifestyleCost() | currencyFormat }}
              </p>
            </div>
            @if (crownCluster()) {
              <div class="flex items-center gap-2 px-3 py-2 rounded-xl"
                [style.background]="crownCluster()!.color + '15'"
                [style.border]="'1.5px solid ' + crownCluster()!.color + '35'">
                <span style="font-size: 1.125rem;">👑</span>
                <div>
                  <p style="font-size: 0.6875rem; font-weight: 700; color: var(--color-text-muted);">Biggest Cluster</p>
                  <p style="font-size: 0.8125rem; font-weight: 700;" [style.color]="crownCluster()!.color">
                    {{ crownCluster()!.label }}
                  </p>
                </div>
              </div>
            }
          </div>

          <!-- Proportional bar -->
          <div style="display: flex; height: 28px; border-radius: 10px; overflow: hidden; gap: 2px;">
            @for (cluster of clusters(); track cluster.id) {
              @if (cluster.total > 0) {
                <div
                  style="display: flex; align-items: center; justify-content: center; transition: width 0.6s ease; cursor: default; overflow: hidden; min-width: 0;"
                  [style.width]="cluster.widthPct + '%'"
                  [style.background]="cluster.color"
                  [title]="cluster.label + ': ' + cluster.total"
                >
                  @if (cluster.widthPct > 8) {
                    <span style="font-size: 0.65rem; font-weight: 700; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 4px;">
                      {{ cluster.icon }} {{ cluster.widthPct | number:'1.0-0' }}%
                    </span>
                  }
                </div>
              }
            }
          </div>

          <!-- Legend row -->
          <div class="flex flex-wrap gap-3 mt-3">
            @for (cluster of clusters(); track cluster.id) {
              @if (cluster.total > 0) {
                <span class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--color-text-muted);">
                  <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%;"
                    [style.background]="cluster.color"></span>
                  {{ cluster.icon }} {{ cluster.label }}
                </span>
              }
            }
          </div>
        </div>

        <!-- ── Cluster Cards Grid ── -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (cluster of clusters(); track cluster.id) {
            <div class="ft-card flex flex-col"
              [style.border]="cluster.isCrown ? '1.5px solid ' + cluster.color + '60' : '1.5px solid var(--color-border)'"
              [style.background]="cluster.isCrown ? cluster.color + '06' : 'var(--color-surface)'">

              <!-- Cluster header -->
              <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                    [style.background]="cluster.color + '18'">
                    {{ cluster.icon }}
                  </div>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.875rem; color: var(--color-text-primary);">
                        {{ cluster.label }}
                      </p>
                      @if (cluster.isCrown) {
                        <span style="font-size: 0.875rem;">👑</span>
                      }
                    </div>
                    <p style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 1px;">
                      {{ cluster.items.length }} categories
                    </p>
                  </div>
                </div>
                <span class="badge"
                  [style.background]="cluster.color + '18'"
                  [style.color]="cluster.color"
                  [style.border]="'1px solid ' + cluster.color + '35'"
                  style="font-size: 0.6875rem; font-weight: 700; white-space: nowrap;">
                  {{ cluster.widthPct | number:'1.0-0' }}%
                </span>
              </div>

              <!-- Total -->
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 1.375rem; color: var(--color-text-primary); margin-bottom: 12px; letter-spacing: -0.02em;">
                {{ cluster.total | currencyFormat }}
              </p>

              <!-- Proportional bar -->
              <app-progress-bar class="mb-3" [percentage]="cluster.widthPct" [color]="cluster.color" [showLabel]="false"></app-progress-bar>

              <!-- Sub-items breakdown -->
              @if (cluster.items.length > 0) {
                <div class="space-y-1.5 mt-auto">
                  @for (item of cluster.items.slice(0, 4); track item.categoryId) {
                    <div class="flex items-center justify-between">
                      <span style="font-size: 0.6875rem; color: var(--color-text-muted);">
                        {{ getCategoryIcon(item.categoryId) }} {{ item.categoryName }}
                      </span>
                      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.6875rem; font-weight: 600; color: var(--color-text-secondary);">
                        {{ item.total | currencyFormat }}
                      </span>
                    </div>
                  }
                  @if (cluster.items.length > 4) {
                    <p style="font-size: 0.625rem; color: var(--color-text-muted); text-align: right;">
                      +{{ cluster.items.length - 4 }} more
                    </p>
                  }
                </div>
              } @else {
                <div class="flex-1 flex items-center justify-center py-4">
                  <p style="font-size: 0.75rem; color: var(--color-text-muted);">No spending this period</p>
                </div>
              }
            </div>
          }
        </div>

        <!-- ── Uncategorised ── -->
        @if (uncategorisedTotal() > 0) {
          <div class="ft-card" style="border: 1px dashed var(--color-border);">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: var(--color-bg);">
                  <span>📦</span>
                </div>
                <div>
                  <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">Other / Uncategorised</p>
                  <p style="font-size: 0.6875rem; color: var(--color-text-muted);">
                    {{ uncategorisedItems().length }} categories not mapped to a lifestyle cluster
                  </p>
                </div>
              </div>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem; color: var(--color-text-primary);">
                {{ uncategorisedTotal() | currencyFormat }}
              </p>
            </div>
          </div>
        }

        <!-- ── Insights Footer ── -->
        <div class="ft-card" style="background: linear-gradient(135deg, rgba(99,102,241,0.06), rgba(139,92,246,0.06)); border: 1.5px solid rgba(99,102,241,0.2);">
          <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 12px;">
            True Cost Breakdown
          </h4>
          <div class="space-y-2">
            @for (cluster of clusters(); track cluster.id) {
              @if (cluster.total > 0) {
                <div class="flex items-center gap-3">
                  <span style="font-size: 0.875rem; min-width: 20px;">{{ cluster.icon }}</span>
                  <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px;">
                      <span style="font-size: 0.75rem; font-weight: 600; color: var(--color-text-primary);">{{ cluster.label }}</span>
                      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; font-weight: 700;" [style.color]="cluster.color">
                        {{ cluster.total | currencyFormat }}
                      </span>
                    </div>
                    <div style="height: 4px; border-radius: 9999px; background: var(--color-border); overflow: hidden;">
                      <div style="height: 100%; border-radius: 9999px; transition: width 0.6s ease;"
                        [style.width]="cluster.widthPct + '%'"
                        [style.background]="cluster.color">
                      </div>
                    </div>
                  </div>
                  <span style="font-size: 0.6875rem; font-weight: 700; color: var(--color-text-muted); min-width: 32px; text-align: right;">
                    {{ cluster.widthPct | number:'1.0-0' }}%
                  </span>
                </div>
              }
            }
          </div>
        </div>

      }
    </div>
  `,
})
export class DepmapComponent implements OnInit {
  private readonly analyticsService = inject(AnalyticsService);

  readonly loading = signal(true);
  private readonly dashboard = signal<DashboardAnalytics | null>(null);

  readonly clusters = computed<ClusterResult[]>(() => {
    const d = this.dashboard();
    if (!d?.topCategories?.length) return CLUSTERS.map(c => ({
      ...c, total: 0, items: [], isCrown: false, widthPct: 0,
    }));

    const topCats = d.topCategories;

    // Map each top category into a cluster
    const clusterTotals = new Map<string, {
      total: number;
      items: { categoryId: string; categoryName: string; total: number; percentage: number }[];
    }>();

    CLUSTERS.forEach(c => clusterTotals.set(c.id, { total: 0, items: [] }));

    const mappedIds = new Set<string>();

    topCats.forEach(cat => {
      let matched = false;
      for (const cluster of CLUSTERS) {
        if (matchesCluster(cat.categoryId, cluster.categories)) {
          const bucket = clusterTotals.get(cluster.id)!;
          bucket.total += cat.total;
          bucket.items.push(cat);
          mappedIds.add(cat.categoryId);
          matched = true;
          break;
        }
      }
      if (!matched) {
        // Try matching by category name partial
        for (const cluster of CLUSTERS) {
          const nameLower = cat.categoryName.toLowerCase();
          if (cluster.categories.some(k => nameLower.includes(k))) {
            const bucket = clusterTotals.get(cluster.id)!;
            bucket.total += cat.total;
            bucket.items.push(cat);
            mappedIds.add(cat.categoryId);
            matched = true;
            break;
          }
        }
      }
    });

    const grandTotal = Array.from(clusterTotals.values()).reduce((s, b) => s + b.total, 0);
    const maxTotal = Math.max(...Array.from(clusterTotals.values()).map(b => b.total), 1);

    const crownId = Array.from(clusterTotals.entries())
      .reduce((best, [id, b]) => b.total > (clusterTotals.get(best)?.total ?? 0) ? id : best,
        CLUSTERS[0].id);

    return CLUSTERS.map(c => {
      const bucket = clusterTotals.get(c.id)!;
      return {
        ...c,
        total: bucket.total,
        items: bucket.items.sort((a, b) => b.total - a.total),
        isCrown: c.id === crownId && bucket.total > 0,
        widthPct: grandTotal > 0 ? Math.round((bucket.total / grandTotal) * 100) : 0,
      };
    });
  });

  readonly totalLifestyleCost = computed(() =>
    this.clusters().reduce((s, c) => s + c.total, 0)
  );

  readonly crownCluster = computed(() => this.clusters().find(c => c.isCrown) ?? null);

  readonly uncategorisedItems = computed<CategoryExpenseSummary[]>(() => {
    const d = this.dashboard();
    if (!d?.topCategories?.length) return [];
    const topCats = d.topCategories;
    return topCats.filter(cat => {
      for (const cluster of CLUSTERS) {
        if (matchesCluster(cat.categoryId, cluster.categories)) return false;
        const nameLower = cat.categoryName.toLowerCase();
        if (cluster.categories.some(k => nameLower.includes(k))) return false;
      }
      return true;
    });
  });

  readonly uncategorisedTotal = computed(() =>
    this.uncategorisedItems().reduce((s, c) => s + c.total, 0)
  );

  getCategoryIcon(id: string): string {
    return EXPENSE_CATEGORIES.find(c => c.id === id)?.icon ?? '📦';
  }

  ngOnInit(): void {
    this.analyticsService.getDashboard().subscribe({
      next: data => {
        this.dashboard.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
