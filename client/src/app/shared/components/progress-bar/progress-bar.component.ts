import { Component, input, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-progress-bar',
  standalone: true,
  imports: [DecimalPipe],
  styles: [`
    .pb-dot {
      border-radius: 50%;
      flex-shrink: 0;
      transition: background 0.45s ease, box-shadow 0.35s ease, transform 0.35s cubic-bezier(0.34,1.56,0.64,1);
    }
    .pb-seg {
      flex: 1;
      transition: background 0.45s ease, box-shadow 0.35s ease;
    }
  `],
  template: `
    <div class="w-full">

      <!-- Label row -->
      @if (showLabel()) {
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.4rem;">
          <span style="font-size: 0.75rem; color: var(--color-text-secondary);">{{ label() }}</span>
          <span
            class="tabular"
            style="font-size: 0.625rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em;"
            [style.color]="labelColor()"
          >{{ cappedPercentage() | number:'1.0-0' }}%</span>
        </div>
      }

      <!-- ── DOT type ─────────────────────────────────────────── -->
      @if (type() === 'dots') {
        <div
          style="display: flex; align-items: center; flex-wrap: nowrap;"
          [style.gap]="dotGap()"
        >
          @for (i of barArray(); track $index) {
            <div
              class="pb-dot"
              [style.width]="dotSize()"
              [style.height]="dotSize()"
              [style.background]="$index < filledCount()
                ? accentColor()
                : 'var(--color-border)'"
              [style.opacity]="$index >= filledCount() ? '0.45' : '1'"
              [style.transform]="isLeadingDot($index) ? 'scale(1.18)' : 'scale(1)'"
              [style.boxShadow]="isLeadingDot($index) ? leadingGlow() : 'none'"
            ></div>
          }
        </div>
      }

      <!-- ── SEGMENTS type ────────────────────────────────────── -->
      @if (type() === 'segments') {
        <div
          style="display: flex; gap: 2px;"
          [style.height]="segHeight()"
        >
          @for (i of barArray(); track $index) {
            <div
              class="pb-seg"
              [style.borderRadius]="segRadius()"
              [style.background]="$index < filledCount()
                ? segColor($index)
                : 'var(--color-border)'"
              [style.opacity]="$index >= filledCount() ? '0.5' : '1'"
              [style.boxShadow]="isLeadingDot($index) ? leadingGlow() : 'none'"
            ></div>
          }
        </div>
      }

      <!-- Milestone labels -->
      @if (showMilestones()) {
        <div style="display: flex; justify-content: space-between; margin-top: 0.35rem;">
          @for (ml of milestoneLabels; track ml) {
            <span style="font-size: 0.5rem; font-weight: 700; letter-spacing: 0.07em; color: var(--color-text-muted); text-transform: uppercase;">{{ ml }}</span>
          }
        </div>
      }
    </div>
  `,
})
export class ProgressBarComponent {
  /** Core inputs — all backward-compatible */
  readonly percentage     = input.required<number>();
  readonly label          = input<string>('');
  readonly showLabel      = input<boolean>(true);
  readonly variant        = input<'default' | 'success' | 'warning' | 'danger'>('default');
  readonly size           = input<'xs' | 'sm' | 'md' | 'lg'>('sm');
  readonly showMilestones = input<boolean>(false);
  readonly striped        = input<boolean>(false); // API compat
  readonly segments       = input<number>(10);

  /** Visual style: discrete dots or horizontal segment bars */
  readonly type = input<'dots' | 'segments'>('segments');

  /** Optional custom accent color — overrides variant-based color when provided */
  readonly color = input<string>('');

  readonly milestoneLabels = ['0', '25%', '50%', '75%', '100%'];

  readonly cappedPercentage = computed(() =>
    Math.min(100, Math.max(0, this.percentage()))
  );

  readonly filledCount = computed(() =>
    Math.round(this.cappedPercentage() / 100 * this.segments())
  );

  readonly barArray = computed(() =>
    Array.from({ length: this.segments() }, (_, i) => i)
  );

  // ── Dot sizing ───────────────────────────────────────────────
  dotSize(): string {
    switch (this.size()) {
      case 'xs': return '8px';
      case 'sm': return '12px';
      case 'md': return '16px';
      case 'lg': return '20px';
    }
  }

  dotGap(): string {
    switch (this.size()) {
      case 'xs': return '3px';
      case 'sm': return '4px';
      case 'md': return '5px';
      case 'lg': return '6px';
    }
  }

  // ── Segment sizing ───────────────────────────────────────────
  segHeight(): string {
    switch (this.size()) {
      case 'xs': return '5px';
      case 'sm': return '8px';
      case 'md': return '11px';
      case 'lg': return '14px';
    }
  }

  segRadius(): string {
    return this.size() === 'xs' ? '2px' : '3px';
  }

  isLeadingDot(index: number): boolean {
    const f = this.filledCount();
    return f > 0 && index === f - 1 && this.size() !== 'xs';
  }

  accentColor(): string {
    if (this.color()) return this.color();
    const pct = this.cappedPercentage();
    if (pct >= 100) return '#ef4444';
    if (pct >= 80)  return '#f59e0b';
    switch (this.variant()) {
      case 'success': return '#10b981';
      case 'danger':  return '#ef4444';
      case 'warning': return '#f59e0b';
      default:        return '#ff475a';
    }
  }

  segColor(index: number): string {
    if (this.color()) return this.color();
    const pct = this.cappedPercentage();
    if (pct >= 100) return '#ef4444';
    if (pct >= 80)  return '#f59e0b';
    switch (this.variant()) {
      case 'success': return '#10b981';
      case 'danger':  return '#ef4444';
      case 'warning': return '#f59e0b';
    }
    // Default: subtle coral gradient left → right
    const n = this.segments();
    const t = n > 1 ? index / (n - 1) : 0.5;
    const r = Math.round(255 - t * 18);
    const g = Math.round(71  + t * 22);
    const b = Math.round(90  + t * 8);
    return `rgb(${r},${g},${b})`;
  }

  leadingGlow(): string {
    const pct = this.cappedPercentage();
    if (pct >= 100) return '0 0 7px 2px rgba(239,68,68,0.7)';
    if (pct >= 80)  return '0 0 7px 2px rgba(245,158,11,0.7)';
    switch (this.variant()) {
      case 'success': return '0 0 7px 2px rgba(16,185,129,0.7)';
      case 'danger':  return '0 0 7px 2px rgba(239,68,68,0.7)';
      case 'warning': return '0 0 7px 2px rgba(245,158,11,0.7)';
      default:        return '0 0 7px 2px rgba(255,71,90,0.65)';
    }
  }

  labelColor(): string {
    if (this.percentage() >= 100) return '#dc2626';
    if (this.percentage() >= 80)  return '#d97706';
    return 'var(--color-text-secondary)';
  }
}
