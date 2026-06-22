import { Directive, ElementRef, HostListener, Input, OnDestroy, inject } from '@angular/core';

/**
 * Lightweight, polished tooltip. Renders a floating label above the host on
 * hover/focus — body-appended so it is never clipped by `overflow:hidden`
 * containers (e.g. the action tray on list rows). Reused app-wide for icon
 * buttons so hover affordances look consistent and premium.
 *
 *   <button ftTip="Edit">…</button>
 */
@Directive({ selector: '[ftTip]', standalone: true })
export class TooltipDirective implements OnDestroy {
  @Input('ftTip') text = '';

  private readonly host = inject(ElementRef<HTMLElement>);
  private tip: HTMLElement | null = null;

  @HostListener('mouseenter') onEnter(): void { this.show(); }
  @HostListener('mouseleave') onLeave(): void { this.hide(); }
  @HostListener('focus') onFocus(): void { this.show(); }
  @HostListener('blur') onBlur(): void { this.hide(); }
  @HostListener('click') onClick(): void { this.hide(); }

  private show(): void {
    if (!this.text || this.tip || typeof document === 'undefined') return;
    const tip = document.createElement('div');
    tip.textContent = this.text;
    Object.assign(tip.style, {
      position: 'fixed', zIndex: '10000', padding: '0.3rem 0.55rem', borderRadius: '0.5rem',
      fontSize: '0.7rem', fontWeight: '600', letterSpacing: '0.01em', whiteSpace: 'nowrap',
      color: '#fff', background: 'rgba(17,17,19,0.92)', boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
      pointerEvents: 'none', opacity: '0', backdropFilter: 'blur(6px)',
      transition: 'opacity 0.14s ease, transform 0.2s cubic-bezier(0.34,1.56,0.64,1)',
      transform: 'translateX(-50%) translateY(4px) scale(0.96)', transformOrigin: 'bottom center',
    } as CSSStyleDeclaration);

    const arrow = document.createElement('div');
    Object.assign(arrow.style, {
      position: 'absolute', left: '50%', bottom: '-3px', width: '6px', height: '6px',
      background: 'inherit', transform: 'translateX(-50%) rotate(45deg)', borderRadius: '1px',
    } as CSSStyleDeclaration);
    tip.appendChild(arrow);

    document.body.appendChild(tip);
    this.tip = tip;

    const r = this.host.nativeElement.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    tip.style.left = `${r.left + r.width / 2}px`;
    tip.style.top = `${r.top - t.height - 8}px`;

    requestAnimationFrame(() => {
      if (this.tip) {
        this.tip.style.opacity = '1';
        this.tip.style.transform = 'translateX(-50%) translateY(0) scale(1)';
      }
    });
  }

  private hide(): void {
    this.tip?.remove();
    this.tip = null;
  }

  ngOnDestroy(): void { this.hide(); }
}
