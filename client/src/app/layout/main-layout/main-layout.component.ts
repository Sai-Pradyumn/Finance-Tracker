import { Component, signal, inject, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { NavbarComponent } from '../navbar/navbar.component';
import { QuickCaptureComponent } from '../../shared/components/quick-capture/quick-capture.component';
import { FloatingOrbComponent } from '../../shared/components/floating-orb/floating-orb.component';
import { AiChatComponent } from '../../shared/components/ai-chat/ai-chat.component';
import { QuickNoteModalComponent } from '../../shared/components/quick-note/quick-note-modal.component';
import { DocScannerComponent } from '../../shared/components/doc-scanner/doc-scanner.component';
import { OfflineIndicatorComponent } from '../../shared/components/offline-indicator/offline-indicator.component';
import { DrillDownHostComponent } from '../../shared/components/drill-down/drill-down-host.component';
import { EmailVerifyBannerComponent } from '../../shared/components/email-verify-banner/email-verify-banner.component';
import { OfflineService } from '../../core/services/offline.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SidebarComponent, NavbarComponent, QuickCaptureComponent, FloatingOrbComponent, AiChatComponent, QuickNoteModalComponent, DocScannerComponent, OfflineIndicatorComponent, DrillDownHostComponent, EmailVerifyBannerComponent],
  template: `
    <app-offline-indicator />
    <app-drill-down-host />
    <div class="flex h-screen overflow-hidden" style="background: var(--color-bg)">

      <!-- Desktop sidebar (hidden on mobile) -->
      <div class="hidden lg:flex h-full">
        <app-sidebar
          [isCollapsed]="sidebarCollapsed()"
          (toggleCollapse)="toggleSidebar()"
        />
      </div>

      <!-- Mobile sidebar drawer -->
      @if (mobileSidebarOpen()) {
        <!-- Backdrop -->
        <div
          class="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          style="animation: fadeIn 0.2s ease both;"
          (click)="mobileSidebarOpen.set(false)"
        ></div>
        <!-- Drawer -->
        <div
          class="fixed left-0 top-0 h-full z-50 lg:hidden flex"
          style="animation: slideInLeft 0.28s cubic-bezier(0.34,1.08,0.64,1) both;"
        >
          <app-sidebar
            [isCollapsed]="false"
            (toggleCollapse)="mobileSidebarOpen.set(false)"
          />
        </div>
      }

      <!-- Main content area -->
      <div class="flex-1 flex flex-col min-w-0 transition-all duration-300" style="overflow: visible;">

        <!-- Sticky top navbar -->
        <app-navbar (menuClick)="toggleMobileSidebar()" />

        <!-- Unverified-email prompt (dismissible) -->
        <app-email-verify-banner />

        <!-- Quick-capture modal (no FAB — orb handles that) -->
        <app-quick-capture />

        <!-- Floating utility orb (replaces old FAB) -->
        <app-floating-orb />

        <!-- Floating AI Chat -->
        <app-ai-chat />

        <!-- Quick Note Modal -->
        <app-quick-note-modal />

        <!-- Document Scanner -->
        <app-doc-scanner />

        <!-- Scrollable content -->
        <main
          class="flex-1 overflow-y-auto scrollbar-thin pb-20 lg:pb-6"
          style="background: var(--color-bg)"
        >
          <div class="max-w-7xl mx-auto px-4 sm:px-6 py-6 animate-fade-in-up">
            <router-outlet />
          </div>
        </main>
      </div>

      <!-- Mobile bottom navigation -->
      <nav
        class="fixed bottom-0 left-0 right-0 lg:hidden z-30 flex items-center justify-around px-2 py-2 border-t"
        style="background: var(--navbar-bg); border-color: var(--navbar-border); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);"
      >
        @for (item of mobileNavItems; track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="mobile-nav-active"
            [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            class="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all duration-200 text-slate-400 hover:text-primary-600 min-w-0 flex-1"
          >
            <span class="text-xl leading-none">{{ item.icon }}</span>
            <span class="text-[10px] font-medium truncate">{{ item.label }}</span>
          </a>
        }
      </nav>
    </div>

    <style>
      .mobile-nav-active {
        color: #FF5C5C !important;
        background: rgba(255,92,92,0.08);
      }
      .mobile-nav-active span:first-child {
        transform: scale(1.15);
        display: inline-block;
      }
    </style>
  `,
})
export class MainLayoutComponent implements OnInit {
  private readonly offlineSvc = inject(OfflineService);
  readonly sidebarCollapsed = signal(false);
  readonly mobileSidebarOpen = signal(false);

  ngOnInit(): void {
    this.offlineSvc.init();
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update(v => !v);
  }

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update(v => !v);
  }

  readonly mobileNavItems = [
    { label: 'Dashboard', icon: '📊', route: '/dashboard'  },
    { label: 'Today',     icon: '☀️', route: '/today'      },
    { label: 'Expenses',  icon: '💸', route: '/expenses'   },
    { label: 'AI Copilot',icon: '🤖', route: '/ai-copilot' },
    { label: 'Goals',     icon: '⭐', route: '/goals'      },
  ];
}
