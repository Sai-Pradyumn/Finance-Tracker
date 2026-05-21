import { Component, input, computed } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  standalone: true,
  template: `
    @switch (variant()) {
      @case ('card') {
        <div
          class="rounded-2xl p-6 animate-pulse"
          style="background: var(--color-surface); border: 1px solid var(--color-border); min-height: 10rem;"
        >
          <div class="flex items-start justify-between mb-5">
            <div class="w-9 h-9 rounded-xl shimmer flex-shrink-0"></div>
            <div class="w-16 h-5 rounded-lg shimmer"></div>
          </div>
          <div class="w-3/5 h-8 rounded-lg shimmer mb-2.5"></div>
          <div class="w-2/5 h-3.5 rounded shimmer mb-2"></div>
          <div class="w-1/3 h-3 rounded shimmer opacity-50"></div>
        </div>
      }
      @case ('table') {
        <div
          class="rounded-2xl overflow-hidden animate-pulse"
          style="background: var(--color-surface); border: 1px solid var(--color-border);"
        >
          <!-- Header -->
          <div
            class="flex items-center gap-4 px-4 py-3"
            style="background: var(--color-bg-secondary); border-bottom: 1px solid var(--color-border);"
          >
            <div class="h-3 rounded shimmer" style="width: 2rem; flex-shrink: 0;"></div>
            <div class="h-3 rounded shimmer flex-1"></div>
            <div class="h-3 rounded shimmer" style="width: 5rem; flex-shrink: 0;"></div>
            <div class="h-3 rounded shimmer" style="width: 4rem; flex-shrink: 0;"></div>
            <div class="h-3 rounded shimmer" style="width: 3rem; flex-shrink: 0;"></div>
          </div>
          <!-- Rows -->
          @for (row of tableRows; track $index) {
            <div
              class="flex items-center gap-4 px-4 py-3.5"
              [style.borderBottom]="$index < tableRows.length - 1 ? '1px solid var(--color-border)' : 'none'"
            >
              <div class="w-8 h-8 rounded-full shimmer flex-shrink-0"></div>
              <div class="flex-1 space-y-1.5">
                <div class="h-3.5 rounded shimmer w-2/5"></div>
                <div class="h-2.5 rounded shimmer w-1/4 opacity-60"></div>
              </div>
              <div class="h-3.5 rounded shimmer" style="width: 5rem; flex-shrink: 0;"></div>
              <div class="h-3.5 rounded shimmer" style="width: 4rem; flex-shrink: 0;"></div>
              <div class="h-6 rounded-lg shimmer" style="width: 4rem; flex-shrink: 0;"></div>
            </div>
          }
        </div>
      }
      @case ('circle') {
        <div class="w-12 h-12 rounded-full shimmer animate-pulse"></div>
      }
      @case ('chart') {
        <div class="animate-pulse space-y-3">
          <div class="flex items-end gap-2 h-44 px-2">
            @for (h of chartBars; track $index) {
              <div class="flex-1 rounded-t-lg shimmer" [style.height]="h"></div>
            }
          </div>
          <!-- X-axis labels -->
          <div class="flex gap-2 px-2">
            @for (h of chartBars; track $index) {
              <div class="flex-1 h-2 rounded shimmer opacity-50"></div>
            }
          </div>
          <!-- Legend row -->
          <div class="flex gap-4 justify-center pt-1">
            @for (i of [1,2,3,4]; track i) {
              <div class="flex items-center gap-1.5">
                <div class="w-2.5 h-2.5 rounded-sm shimmer"></div>
                <div class="h-2 w-10 rounded shimmer opacity-60"></div>
              </div>
            }
          </div>
        </div>
      }
      @case ('list') {
        <div
          class="rounded-2xl overflow-hidden animate-pulse"
          style="background: var(--color-surface); border: 1px solid var(--color-border);"
        >
          @for (row of listRows(); track $index) {
            <div
              class="flex items-center gap-3 px-4 py-3.5"
              [style.borderBottom]="$index < listRows().length - 1 ? '1px solid var(--color-border)' : 'none'"
            >
              <!-- Icon circle -->
              <div class="w-9 h-9 rounded-xl shimmer flex-shrink-0"></div>
              <!-- Text block -->
              <div class="flex-1 space-y-1.5">
                <div class="h-3.5 rounded shimmer" [style.width]="listTitleWidth($index)"></div>
                <div class="h-2.5 rounded shimmer w-1/4 opacity-60"></div>
              </div>
              <!-- Right amount -->
              <div class="flex flex-col items-end gap-1.5 flex-shrink-0">
                <div class="h-3.5 rounded shimmer" style="width: 4.5rem;"></div>
                <div class="h-2.5 rounded shimmer opacity-50" style="width: 2.5rem;"></div>
              </div>
            </div>
          }
        </div>
      }
      @case ('stat-row') {
        <div class="grid gap-3 animate-pulse" [style.gridTemplateColumns]="statRowColumns()">
          @for (card of statRowCards(); track $index) {
            <div
              class="rounded-2xl p-5"
              style="background: var(--color-surface); border: 1px solid var(--color-border); min-height: 8rem;"
            >
              <div class="flex items-start justify-between mb-4">
                <div class="w-9 h-9 rounded-xl shimmer flex-shrink-0"></div>
                <div class="w-12 h-4 rounded-lg shimmer"></div>
              </div>
              <div class="w-3/5 h-7 rounded-lg shimmer mb-2"></div>
              <div class="w-2/5 h-3 rounded shimmer opacity-60"></div>
            </div>
          }
        </div>
      }
      @case ('form') {
        <div class="space-y-5 animate-pulse">
          @for (field of [1, 2, 3]; track field) {
            <div class="space-y-2">
              <!-- Label shimmer -->
              <div class="h-2.5 rounded shimmer" style="width: 5rem;"></div>
              <!-- Input shimmer -->
              <div class="w-full h-11 rounded-xl shimmer"></div>
            </div>
          }
          <!-- Submit button shimmer -->
          <div class="h-11 w-full rounded-xl shimmer mt-2 opacity-70"></div>
        </div>
      }
      @case ('timeline') {
        <div class="space-y-0 animate-pulse">
          @for (item of timelineItems; track $index) {
            <div class="flex gap-3 relative">
              <!-- Dot + line column -->
              <div class="flex flex-col items-center flex-shrink-0" style="width: 1.5rem;">
                <div class="w-3 h-3 rounded-full shimmer flex-shrink-0 mt-1"></div>
                @if ($index < timelineItems.length - 1) {
                  <div class="flex-1 w-px mt-1 mb-1" style="background: var(--color-border); min-height: 2rem;"></div>
                }
              </div>
              <!-- Text block -->
              <div class="flex-1 pb-5 space-y-1.5">
                <div class="h-3.5 rounded shimmer" [style.width]="timelineTitleWidth($index)"></div>
                <div class="h-2.5 rounded shimmer w-1/3 opacity-60"></div>
                <div class="h-2 rounded shimmer w-1/4 opacity-40"></div>
              </div>
            </div>
          }
        </div>
      }
      @default {
        <div class="space-y-2.5 animate-pulse">
          @for (line of lineArray(); track $index) {
            <div
              class="h-4 rounded-md shimmer"
              [style.width]="lineWidth($index)"
            ></div>
          }
        </div>
      }
    }
  `,
})
export class SkeletonComponent {
  readonly variant = input<'text' | 'card' | 'circle' | 'table' | 'chart' | 'list' | 'stat-row' | 'form' | 'timeline'>('text');
  readonly lines   = input<number>(1);
  readonly count   = input<number>(-1); /* -1 = use variant default */

  /* ── Computed arrays ── */
  readonly lineArray = computed(() => Array.from({ length: this.lines() }));

  readonly listRows = computed(() => {
    const n = this.count() >= 1 ? this.count() : 5;
    return Array.from({ length: n });
  });

  readonly statRowCards = computed(() => {
    const n = this.count() >= 1 ? this.count() : 4;
    return Array.from({ length: n });
  });

  readonly statRowColumns = computed(() => {
    const n = this.count() >= 1 ? this.count() : 4;
    return `repeat(${n}, minmax(140px, 1fr))`;
  });

  /* ── Static arrays ── */
  readonly tableRows    = Array.from({ length: 5 });
  readonly timelineItems = Array.from({ length: 5 });
  readonly chartBars    = ['55%', '80%', '40%', '90%', '65%', '45%', '70%', '85%', '50%', '75%', '60%', '95%'];

  /* ── Width helpers ── */
  lineWidth(i: number): string {
    const widths = ['100%', '83%', '91%', '75%', '66%', '88%'];
    return widths[i % widths.length];
  }

  listTitleWidth(i: number): string {
    const widths = ['45%', '38%', '52%', '41%', '35%'];
    return widths[i % widths.length];
  }

  timelineTitleWidth(i: number): string {
    const widths = ['55%', '42%', '60%', '38%', '50%'];
    return widths[i % widths.length];
  }
}
