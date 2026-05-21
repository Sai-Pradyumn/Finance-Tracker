import { Component, input, computed } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface BannerKpi {
  label: string;
  value: string;
  color?: string;
}

const GRADIENTS: Record<string, string> = {
  coral:  'linear-gradient(135deg, #FF6B6B 0%, #FF4757 55%, #E84545 100%)',
  green:  'linear-gradient(135deg, #16A34A 0%, #047857 55%, #065F46 100%)',
  teal:   'linear-gradient(135deg, #0D9488 0%, #0891B2 55%, #0E7490 100%)',
  violet: 'linear-gradient(135deg, #312E81 0%, #4F46E5 50%, #7C3AED 100%)',
  indigo: 'linear-gradient(135deg, #6366F1 0%, #4F46E5 50%, #4338CA 100%)',
  amber:  'linear-gradient(135deg, #D97706 0%, #B45309 55%, #92400E 100%)',
  gold:   'linear-gradient(135deg, #F59E0B 0%, #D97706 55%, #B45309 100%)',
};

const VALID_SCENES = ['coral', 'green', 'teal', 'violet', 'indigo', 'amber', 'gold'];

@Component({
  selector: 'app-banner-hero',
  standalone: true,
  imports: [RouterLink],
  styles: [`
    .bh-wrap {
      position: relative;
      border-radius: 1.5rem;
      z-index: 2;
      overflow: visible;
    }
    .bh-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
    }
    .bh-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1px);
      background-size: 28px 28px;
      pointer-events: none;
    }
    .bh-radial {
      position: absolute;
      inset: 0;
      background: radial-gradient(ellipse at 28% 28%, rgba(255,255,255,0.10) 0%, transparent 55%);
    }
    .bh-content {
      position: relative;
      z-index: 10;
      padding: 2rem 2.5rem;
    }
    .bh-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1.5rem;
      flex-wrap: wrap;
      margin-bottom: 0;
    }
    .bh-left { flex: 1; min-width: 0; }
    .bh-eyebrow {
      display: block;
      font-size: 0.625rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: rgba(255,255,255,0.65);
      margin-bottom: 0.4rem;
    }
    .bh-title {
      font-family: 'Syne', sans-serif;
      font-weight: 800;
      font-size: 2rem;
      color: #fff;
      letter-spacing: -0.04em;
      line-height: 1;
      margin-bottom: 0.375rem;
    }
    .bh-subtitle {
      font-size: 0.875rem;
      color: rgba(255,255,255,0.68);
      line-height: 1.5;
    }
    .bh-kpi-bar {
      display: flex;
      align-items: center;
      background: rgba(0,0,0,0.18);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 1rem;
      padding: 0.875rem 1.25rem;
      flex-wrap: wrap;
      gap: 0;
      margin-top: 1.25rem;
    }
    .bh-kpi {
      display: flex;
      flex-direction: column;
      gap: 3px;
      flex: 1;
      min-width: 72px;
      padding: 0.25rem 0.75rem;
      border-radius: 0.5rem;
      cursor: default;
      transition: background 0.2s;
    }
    .bh-kpi:hover { background: rgba(255,255,255,0.06); }
    .bh-kpi-label {
      font-size: 0.5625rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: rgba(255,255,255,0.55);
    }
    .bh-kpi-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1rem;
      font-weight: 800;
      color: #fff;
      letter-spacing: -0.03em;
    }
    .bh-kpi-sep {
      width: 1px;
      height: 28px;
      background: rgba(255,255,255,0.15);
      flex-shrink: 0;
    }

    /* ═══ SCENE DECORATION SYSTEM ═══
       Each page gets unique shapes — no hover reactions here.
       Hover interactions are dashboard-only (dashboard.component.ts).
    ═══════════════════════════════════ */
    .bh-scene {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: visible;
      z-index: 1;
    }
    .bh-sh, .bh-gl {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      display: none;
    }
    .bh-sh { transition: transform 0.9s cubic-bezier(0.34, 1.56, 0.64, 1); }

    /* ─── coral: classic TR ring cluster + BL ring ─── */
    .bh-scene--coral .bh-sh-1 { display:block; width:380px; height:380px; top:-110px; right:-100px; border:1.5px solid rgba(255,255,255,0.15); animation:bhFloatA 12s ease-in-out infinite; }
    .bh-scene--coral .bh-sh-2 { display:block; width:265px; height:265px; top:-60px; right:-50px; border:1.5px solid rgba(255,255,255,0.09); animation:bhFloatB 9s ease-in-out infinite; }
    .bh-scene--coral .bh-sh-3 { display:block; width:168px; height:168px; top:-10px; right:10px; border:1px solid rgba(255,255,255,0.06); animation:bhFloatA 11s ease-in-out infinite reverse; }
    .bh-scene--coral .bh-sh-4 { display:block; width:330px; height:330px; bottom:-130px; left:-80px; border:1.5px solid rgba(255,71,87,0.14); animation:bhFloatB 10s ease-in-out infinite; }
    .bh-scene--coral .bh-gl-1 { display:block; width:220px; height:220px; top:-40px; right:60px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5s ease-in-out infinite; }
    .bh-scene--coral .bh-gl-2 { display:block; width:160px; height:160px; bottom:-20px; left:40px; background:radial-gradient(circle,rgba(255,71,87,0.10),transparent 65%); animation:bhGlow 5s ease-in-out infinite 2s; }

    /* ─── green: stacked offset rings + filled blob + tiny corner accents ─── */
    .bh-scene--green .bh-sh-1 { display:block; width:340px; height:340px; top:-95px; right:-95px; border:1.5px solid rgba(255,255,255,0.15); animation:bhFloatA 11s ease-in-out infinite; }
    .bh-scene--green .bh-sh-2 { display:block; width:220px; height:220px; top:20px; right:-5px; border:1px solid rgba(255,255,255,0.08); animation:bhFloatB 8s ease-in-out infinite reverse; }
    .bh-scene--green .bh-sh-3 { display:block; width:130px; height:130px; top:-30px; right:85px; background:rgba(255,255,255,0.05); animation:bhFloatA 14s ease-in-out infinite 1s; }
    .bh-scene--green .bh-sh-4 { display:block; width:290px; height:290px; bottom:-105px; left:-65px; border:1.5px solid rgba(16,185,129,0.16); animation:bhFloatB 12s ease-in-out infinite 2s; }
    .bh-scene--green .bh-sh-5 { display:block; width:70px; height:70px; bottom:20px; right:0; border:1px solid rgba(255,255,255,0.08); animation:bhFloatA 7s ease-in-out infinite 0.5s; }
    .bh-scene--green .bh-gl-1 { display:block; width:200px; height:200px; top:-30px; right:50px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5.5s ease-in-out infinite; }
    .bh-scene--green .bh-gl-2 { display:block; width:140px; height:140px; bottom:-15px; left:35px; background:radial-gradient(circle,rgba(16,185,129,0.12),transparent 65%); animation:bhGlow 4.5s ease-in-out infinite 1.5s; }

    /* ─── teal: tight concentric trio TR + filled BL blob + tiny BR dot ─── */
    .bh-scene--teal .bh-sh-1 { display:block; width:400px; height:400px; top:-120px; right:-110px; border:1.5px solid rgba(255,255,255,0.15); animation:bhFloatA 10s ease-in-out infinite; }
    .bh-scene--teal .bh-sh-2 { display:block; width:280px; height:280px; top:-75px; right:-65px; border:1.5px solid rgba(255,255,255,0.10); animation:bhFloatB 7s ease-in-out infinite reverse; }
    .bh-scene--teal .bh-sh-3 { display:block; width:170px; height:170px; top:-30px; right:-10px; border:1px solid rgba(255,255,255,0.06); animation:bhFloatA 13s ease-in-out infinite; }
    .bh-scene--teal .bh-sh-4 { display:block; width:240px; height:240px; bottom:-70px; left:-50px; background:rgba(255,255,255,0.04); animation:bhFloatB 9s ease-in-out infinite; }
    .bh-scene--teal .bh-sh-5 { display:block; width:55px; height:55px; bottom:25px; right:25px; border:1px solid rgba(255,255,255,0.10); animation:bhFloatA 8s ease-in-out infinite 1.5s; }
    .bh-scene--teal .bh-gl-1 { display:block; width:260px; height:260px; top:-50px; right:40px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5s ease-in-out infinite; }
    .bh-scene--teal .bh-gl-2 { display:block; width:180px; height:180px; bottom:-20px; left:20px; background:radial-gradient(circle,rgba(8,145,178,0.12),transparent 65%); animation:bhGlow 4s ease-in-out infinite 2s; }

    /* ─── violet: large TR + floating mid blob + BL ring + TL + BR accents ─── */
    .bh-scene--violet .bh-sh-1 { display:block; width:420px; height:420px; top:-130px; right:-115px; border:1.5px solid rgba(255,255,255,0.14); animation:bhFloatB 13s ease-in-out infinite; }
    .bh-scene--violet .bh-sh-2 { display:block; width:200px; height:200px; top:20px; right:80px; background:rgba(255,255,255,0.05); animation:bhFloatA 9s ease-in-out infinite 1s; }
    .bh-scene--violet .bh-sh-3 { display:block; width:300px; height:300px; bottom:-110px; left:-80px; border:1.5px solid rgba(124,58,237,0.14); animation:bhFloatB 10s ease-in-out infinite 0.5s; }
    .bh-scene--violet .bh-sh-4 { display:block; width:100px; height:100px; top:0; left:10px; border:1px solid rgba(255,255,255,0.08); animation:bhFloatA 11s ease-in-out infinite 2s; }
    .bh-scene--violet .bh-sh-5 { display:block; width:160px; height:160px; bottom:-40px; right:-20px; border:1px solid rgba(255,255,255,0.06); animation:bhFloatB 10s ease-in-out infinite 1s; }
    .bh-scene--violet .bh-gl-1 { display:block; width:320px; height:320px; top:-80px; left:-60px; background:radial-gradient(circle,rgba(255,255,255,0.06),transparent 65%); animation:bhGlow 6s ease-in-out infinite; }
    .bh-scene--violet .bh-gl-2 { display:block; width:200px; height:200px; top:-20px; right:40px; background:radial-gradient(circle,rgba(124,58,237,0.10),transparent 65%); animation:bhGlow 4.5s ease-in-out infinite 1.5s; }

    /* ─── indigo: 4-corner scatter — rings at all 4 corners + inner accent ─── */
    .bh-scene--indigo .bh-sh-1 { display:block; width:320px; height:320px; top:-90px; right:-80px; border:1.5px solid rgba(255,255,255,0.15); animation:bhFloatA 10s ease-in-out infinite; }
    .bh-scene--indigo .bh-sh-2 { display:block; width:220px; height:220px; bottom:-70px; right:-55px; border:1px solid rgba(255,255,255,0.10); animation:bhFloatB 8s ease-in-out infinite 1s; }
    .bh-scene--indigo .bh-sh-3 { display:block; width:260px; height:260px; top:-70px; left:-55px; border:1px solid rgba(255,255,255,0.08); animation:bhFloatA 12s ease-in-out infinite; }
    .bh-scene--indigo .bh-sh-4 { display:block; width:160px; height:160px; bottom:-50px; left:30px; border:1px solid rgba(99,102,241,0.16); animation:bhFloatB 9s ease-in-out infinite 2s; }
    .bh-scene--indigo .bh-sh-5 { display:block; width:100px; height:100px; top:25px; right:25px; background:rgba(255,255,255,0.05); animation:bhFloatA 7s ease-in-out infinite 0.5s; }
    .bh-scene--indigo .bh-gl-1 { display:block; width:250px; height:250px; top:-50px; left:-30px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5s ease-in-out infinite; }
    .bh-scene--indigo .bh-gl-2 { display:block; width:180px; height:180px; bottom:-20px; right:-10px; background:radial-gradient(circle,rgba(99,102,241,0.12),transparent 65%); animation:bhGlow 4s ease-in-out infinite 2s; }

    /* ─── amber: minimal + heavy — 3 large bold rings only ─── */
    .bh-scene--amber .bh-sh-1 { display:block; width:480px; height:480px; top:-150px; right:-140px; border:2px solid rgba(255,255,255,0.13); animation:bhFloatB 14s ease-in-out infinite; }
    .bh-scene--amber .bh-sh-2 { display:block; width:220px; height:220px; top:25px; right:25px; border:1.5px solid rgba(255,255,255,0.08); animation:bhFloatA 9s ease-in-out infinite 1s; }
    .bh-scene--amber .bh-sh-3 { display:block; width:380px; height:380px; bottom:-130px; left:-100px; border:2px solid rgba(245,158,11,0.14); animation:bhFloatB 11s ease-in-out infinite 2s; }
    .bh-scene--amber .bh-gl-1 { display:block; width:220px; height:220px; top:-40px; right:60px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5.5s ease-in-out infinite; }

    /* ─── gold: scattered small dots with 2 rings ─── */
    .bh-scene--gold .bh-sh-1 { display:block; width:280px; height:280px; top:-80px; right:-70px; border:1.5px solid rgba(255,255,255,0.15); animation:bhFloatA 11s ease-in-out infinite; }
    .bh-scene--gold .bh-sh-2 { display:block; width:80px; height:80px; top:20px; right:55px; background:rgba(255,255,255,0.08); animation:bhFloatB 6s ease-in-out infinite 0.5s; }
    .bh-scene--gold .bh-sh-3 { display:block; width:50px; height:50px; top:65px; right:185px; background:rgba(255,255,255,0.06); animation:bhFloatA 8s ease-in-out infinite 1.5s; }
    .bh-scene--gold .bh-sh-4 { display:block; width:200px; height:200px; bottom:-55px; left:-50px; border:1.5px solid rgba(245,158,11,0.16); animation:bhFloatB 9s ease-in-out infinite; }
    .bh-scene--gold .bh-sh-5 { display:block; width:60px; height:60px; bottom:30px; left:110px; background:rgba(255,255,255,0.05); animation:bhFloatA 7s ease-in-out infinite 2s; }
    .bh-scene--gold .bh-gl-1 { display:block; width:200px; height:200px; top:-30px; right:40px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5s ease-in-out infinite; }

    /* ─── custom: tech-circuit feel — many small rings + floating dots ─── */
    .bh-scene--custom .bh-sh-1 { display:block; width:260px; height:260px; top:-65px; right:-65px; border:1px solid rgba(255,255,255,0.15); animation:bhFloatA 9s ease-in-out infinite; }
    .bh-scene--custom .bh-sh-2 { display:block; width:130px; height:130px; top:25px; right:15px; border:1px solid rgba(255,255,255,0.08); animation:bhFloatB 7s ease-in-out infinite reverse; }
    .bh-scene--custom .bh-sh-3 { display:block; width:70px; height:70px; top:-5px; right:100px; background:rgba(255,255,255,0.08); animation:bhFloatA 5s ease-in-out infinite; }
    .bh-scene--custom .bh-sh-4 { display:block; width:45px; height:45px; top:55px; right:165px; background:rgba(255,255,255,0.06); animation:bhFloatB 6s ease-in-out infinite 1s; }
    .bh-scene--custom .bh-sh-5 { display:block; width:180px; height:180px; bottom:-55px; left:-45px; border:1px solid rgba(255,255,255,0.10); animation:bhFloatA 10s ease-in-out infinite 2s; }
    .bh-scene--custom .bh-sh-6 { display:block; width:45px; height:45px; bottom:25px; left:45px; background:rgba(255,255,255,0.06); animation:bhFloatB 5s ease-in-out infinite 0.5s; }
    .bh-scene--custom .bh-gl-1 { display:block; width:280px; height:280px; top:-60px; right:30px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 5s ease-in-out infinite; }
    .bh-scene--custom .bh-gl-2 { display:block; width:160px; height:160px; bottom:-20px; left:30px; background:radial-gradient(circle,rgba(255,255,255,0.07),transparent 65%); animation:bhGlow 4.5s ease-in-out infinite 2s; }

    /* ═══ KEYFRAMES ═══ */
    @keyframes bhFloatA {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33%      { transform: translate(7px,-12px) rotate(5deg); }
      66%      { transform: translate(-5px,7px) rotate(-4deg); }
    }
    @keyframes bhFloatB {
      0%,100% { transform: translate(0,0) scale(1); }
      50%      { transform: translate(9px,9px) scale(1.025); }
    }
    @keyframes bhGlow {
      0%,100% { opacity: 0.65; transform: scale(1); }
      50%      { opacity: 1;    transform: scale(1.1); }
    }
  `],
  template: `
    <div class="bh-wrap">

      <!-- Clipped background layer -->
      <div class="bh-bg">
        <div [style.background]="resolvedGradient()"></div>
        <div style="position:absolute;inset:0;" [style.background]="resolvedGradient()"></div>
        <div class="bh-radial"></div>
        <div class="bh-texture"></div>
      </div>

      <!-- Decorative scene — unique layout per screen, pure float, no hover reactions -->
      <div [class]="'bh-scene bh-scene--' + activeScene()">
        <div class="bh-sh bh-sh-1"></div>
        <div class="bh-sh bh-sh-2"></div>
        <div class="bh-sh bh-sh-3"></div>
        <div class="bh-sh bh-sh-4"></div>
        <div class="bh-sh bh-sh-5"></div>
        <div class="bh-sh bh-sh-6"></div>
        <div class="bh-gl bh-gl-1"></div>
        <div class="bh-gl bh-gl-2"></div>
      </div>

      <!-- Content -->
      <div class="bh-content">
        <div class="bh-header">

          <div class="bh-left">
            <ng-content select="[bannerLeft]" />
            @if (!hasCustomLeft()) {
              @if (eyebrow()) {
                <span class="bh-eyebrow">{{ eyebrow() }}</span>
              }
              @if (title()) {
                <h1 class="bh-title">{{ title() }}</h1>
              }
              @if (subtitle()) {
                <p class="bh-subtitle">{{ subtitle() }}</p>
              }
            }
          </div>

          <div style="flex-shrink:0;display:flex;align-items:flex-start;">
            <ng-content select="[bannerRight]" />
          </div>
        </div>

        @if (kpis().length > 0) {
          <div class="bh-kpi-bar">
            @for (kpi of kpis(); track kpi.label; let last = $last) {
              <div class="bh-kpi">
                <span class="bh-kpi-label">{{ kpi.label }}</span>
                <span class="bh-kpi-value" [style.color]="kpi.color ?? '#fff'">{{ kpi.value }}</span>
              </div>
              @if (!last) {
                <div class="bh-kpi-sep"></div>
              }
            }
          </div>
        }

        <ng-content />
      </div>
    </div>
  `,
})
export class BannerHeroComponent {
  readonly gradient      = input<string>('coral');
  readonly scene         = input<string>('');
  readonly eyebrow       = input<string>('');
  readonly title         = input<string>('');
  readonly subtitle      = input<string>('');
  readonly kpis          = input<BannerKpi[]>([]);
  readonly hasCustomLeft = input<boolean>(false);

  readonly resolvedGradient = computed(() => {
    const g = this.gradient();
    return GRADIENTS[g] ?? g;
  });

  readonly activeScene = computed(() => {
    const s = this.scene();
    if (s) return s;
    const g = this.gradient();
    return VALID_SCENES.includes(g) ? g : 'custom';
  });
}
