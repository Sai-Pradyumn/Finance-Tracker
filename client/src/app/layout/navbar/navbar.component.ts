import {
  Component, inject, output, signal, computed, HostListener,
} from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { NgClass } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ThemeService } from '../../core/services/theme.service';
import { ExpenseService } from '../../features/expenses/services/expense.service';
import { IncomeService } from '../../features/income/services/income.service';
import { GoalService } from '../../features/goals/services/goal.service';

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  type: 'expense' | 'income' | 'goal';
  badge: string;
  badgeColor: string;
  route: string[];
  formattedAmount: string;
  icon: string;
}

interface PaletteCommand {
  id: string;
  label: string;
  description?: string;
  icon: string;
  color: string;
  route: string[] | null;
  shortcut?: string | null;
  alias?: string[];
  type: 'action' | 'nav';
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, NgClass],
  styles: [`
    :host { display: block; flex-shrink: 0; }

    /* ── Header ─────────────────────────────────────────────── */
    .nb-header {
      height: 60px;
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0 1.25rem;
      background: var(--color-surface);
      border-bottom: 1px solid var(--color-border);
      position: sticky;
      top: 0;
      z-index: 50;
    }
    .nb-header::after {
      content: '';
      position: absolute;
      bottom: 0; left: 12%; right: 12%;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(255,92,92,0.32) 38%, rgba(139,92,246,0.22) 62%, transparent);
      pointer-events: none;
    }

    /* ── Search pill ─────────────────────────────────────────── */
    .nb-search-wrap { flex: 1; max-width: 340px; }
    .nb-search-pill {
      width: 100%; height: 36px;
      display: flex; align-items: center; gap: 0.625rem;
      padding: 0 0.75rem;
      border-radius: 99px;
      background: var(--color-bg);
      border: 1.5px solid var(--color-border);
      cursor: pointer; outline: none;
      transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
    }
    .nb-search-pill:hover {
      border-color: var(--color-border-strong);
      background: var(--color-bg-secondary);
      box-shadow: 0 0 0 4px rgba(255,92,92,0.06);
    }
    .nb-search-text {
      flex: 1; font-size: 0.8125rem;
      color: var(--color-text-muted);
      text-align: left; white-space: nowrap;
    }
    .nb-kbd {
      display: inline-flex; align-items: center; gap: 1px;
      padding: 2px 6px; border-radius: 5px;
      background: var(--color-border);
      color: var(--color-text-muted);
      font-size: 10px; font-weight: 600; flex-shrink: 0;
    }

    /* ── Icon buttons ─────────────────────────────────────────── */
    .nb-icon-btn {
      width: 34px; height: 34px; border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      background: transparent; border: none; cursor: pointer;
      color: var(--color-text-secondary); flex-shrink: 0; position: relative;
      transition: background 0.15s, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.15s, color 0.15s;
    }
    .nb-icon-btn:hover {
      background: var(--color-bg-secondary);
      transform: translateY(-1.5px);
      box-shadow: 0 3px 12px rgba(0,0,0,0.1);
      color: var(--color-text-primary);
    }
    .nb-icon-btn:active { transform: translateY(0); box-shadow: none; }

    /* ── Notification badge ──────────────────────────────────── */
    @keyframes nbPulseRing {
      0%, 100% { box-shadow: 0 0 0 0 rgba(255,92,92,0.55); }
      60%       { box-shadow: 0 0 0 5px rgba(255,92,92,0); }
    }
    .nb-badge {
      position: absolute; top: 4px; right: 4px;
      min-width: 16px; height: 16px; padding: 0 3px;
      background: #FF5C5C; color: white;
      font-size: 9px; font-weight: 700; border-radius: 99px;
      display: flex; align-items: center; justify-content: center;
      border: 1.5px solid var(--color-surface);
      animation: nbPulseRing 2.5s ease-in-out infinite;
    }

    /* ── Divider / date ──────────────────────────────────────── */
    .nb-divider { width: 1px; height: 18px; background: var(--color-border-strong); flex-shrink: 0; }
    .nb-date    { font-size: 11px; font-weight: 500; color: var(--color-text-muted); white-space: nowrap; flex-shrink: 0; }

    /* ── Avatar button ───────────────────────────────────────── */
    .nb-avatar-btn {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 4px 8px 4px 4px; border-radius: 12px;
      border: 1.5px solid transparent; background: transparent; cursor: pointer;
      transition: background 0.15s, border-color 0.15s, box-shadow 0.15s; flex-shrink: 0;
    }
    .nb-avatar-btn:hover { background: var(--color-bg-secondary); border-color: var(--color-border); }
    .nb-avatar-btn.nb-open { background: var(--color-bg); border-color: var(--color-border-strong); box-shadow: 0 2px 10px rgba(0,0,0,0.08); }
    .nb-avatar-ring {
      width: 30px; height: 30px; border-radius: 50%;
      padding: 2px; flex-shrink: 0;
      background: linear-gradient(135deg, #FF5C5C, #8B5CF6);
    }
    .nb-avatar-inner {
      width: 100%; height: 100%; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; font-weight: 700; color: white;
    }
    .nb-avatar-name { font-size: 0.875rem; font-weight: 500; color: var(--color-text-primary); }
    .nb-chevron { color: var(--color-text-muted); transition: transform 0.2s; }
    .nb-chevron.nb-open { transform: rotate(180deg); }

    /* ── Dropdown panels ─────────────────────────────────────── */
    @keyframes nbScaleIn {
      from { opacity: 0; transform: scale(0.93) translateY(-8px); }
      to   { opacity: 1; transform: scale(1) translateY(0); }
    }
    .nb-panel {
      position: absolute; right: 0; top: calc(100% + 8px);
      border-radius: 16px; overflow: hidden;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      box-shadow: 0 20px 60px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.08);
      z-index: 50;
      animation: nbScaleIn 0.18s cubic-bezier(0.34,1.56,0.64,1);
      transform-origin: top right;
    }
    .nb-panel-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0.875rem 1rem;
      border-bottom: 1px solid var(--color-border);
    }
    .nb-panel-title {
      font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);
      display: flex; align-items: center; gap: 0.5rem;
    }
    .nb-unread-count {
      background: rgba(255,92,92,0.12); color: #FF5C5C;
      font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 99px;
    }
    .nb-mark-all {
      background: none; border: none; cursor: pointer;
      font-size: 0.75rem; font-weight: 600; color: #FF5C5C;
      transition: opacity 0.15s;
    }
    .nb-mark-all:hover { opacity: 0.7; }

    /* ── Notification rows ───────────────────────────────────── */
    .nb-notif-row {
      display: flex; align-items: flex-start; gap: 0.75rem;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--color-border);
      cursor: pointer; transition: background 0.15s;
    }
    .nb-notif-row:last-child { border-bottom: none; }
    .nb-notif-row:hover { background: var(--color-bg-secondary); }
    .nb-notif-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; margin-top: 5px; }

    /* ── User menu ───────────────────────────────────────────── */
    .nb-up-ring {
      width: 42px; height: 42px; border-radius: 50%;
      padding: 2.5px; flex-shrink: 0;
      background: linear-gradient(135deg, #FF5C5C, #8B5CF6);
    }
    .nb-up-inner {
      width: 100%; height: 100%; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: 15px; font-weight: 700; color: white;
    }
    .nb-menu-sep { height: 1px; background: var(--color-border); margin: 4px 0; }
    .nb-menu-item {
      display: flex; align-items: center; gap: 0.625rem;
      width: calc(100% - 0.5rem); margin: 0 0.25rem;
      padding: 0.5rem 0.75rem; border-radius: 10px;
      font-size: 0.875rem; color: var(--color-text-secondary);
      background: none; border: none; cursor: pointer;
      text-align: left; text-decoration: none;
      transition: background 0.15s, color 0.15s, padding-left 0.15s;
      box-sizing: border-box;
    }
    .nb-menu-item:hover { background: var(--color-bg-secondary); color: var(--color-text-primary); padding-left: 1rem; }
    .nb-menu-item.nb-danger { color: #EF4444; }
    .nb-menu-item.nb-danger:hover { background: rgba(239,68,68,0.07); color: #EF4444; padding-left: 1rem; }
    .nb-menu-icon {
      width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      background: var(--color-bg-secondary); transition: background 0.15s;
    }
    .nb-menu-item:hover .nb-menu-icon { background: var(--color-border); }
    .nb-menu-item.nb-danger .nb-menu-icon { background: rgba(239,68,68,0.08); }
  `],
  template: `
    <header class="nb-header">

      <!-- Mobile hamburger -->
      <button class="nb-icon-btn lg:hidden -ml-1" (click)="menuClick.emit()" aria-label="Toggle sidebar" type="button">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="4" y1="6" x2="20" y2="6"/>
          <line x1="4" y1="12" x2="20" y2="12"/>
          <line x1="4" y1="18" x2="20" y2="18"/>
        </svg>
      </button>

      <!-- Search pill -->
      <div class="nb-search-wrap hidden sm:block">
        <button class="nb-search-pill" type="button" (click)="openSearch()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
            stroke-linecap="round" stroke-linejoin="round" style="color: var(--color-text-muted); flex-shrink: 0;">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <span class="nb-search-text">Search or run a command…</span>
          <span class="nb-kbd hidden sm:inline-flex">⌘K</span>
        </button>
      </div>

      <div style="flex: 1;"></div>

      <!-- Date -->
      <div class="nb-date hidden xl:block">{{ currentDate() }}</div>
      <div class="nb-divider hidden xl:block"></div>

      <!-- Theme toggle -->
      <button class="nb-icon-btn" type="button" (click)="themeService.toggle()" [title]="themeService.isDark() ? 'Light mode' : 'Dark mode'">
        @if (themeService.isDark()) {
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="5"/>
            <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
        } @else {
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 109.79 9.79z"/>
          </svg>
        }
      </button>

      <!-- Notifications -->
      <div class="relative" style="flex-shrink: 0;">
        <button class="nb-icon-btn" type="button" (click)="toggleNotifications()" aria-label="Notifications">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 01-3.46 0"/>
          </svg>
          @if (notificationService.unreadCount() > 0) {
            <span class="nb-badge">
              {{ notificationService.unreadCount() > 9 ? '9+' : notificationService.unreadCount() }}
            </span>
          }
        </button>

        @if (showNotifications()) {
          <div class="nb-panel" style="width: 320px;" (click)="$event.stopPropagation()">
            <div class="nb-panel-header">
              <span class="nb-panel-title">
                🔔 Notifications
                @if (notificationService.unreadCount() > 0) {
                  <span class="nb-unread-count">{{ notificationService.unreadCount() }}</span>
                }
              </span>
              @if (notificationService.unreadCount() > 0) {
                <button class="nb-mark-all" type="button" (click)="markAllRead()">Mark all read</button>
              }
            </div>

            @if (notifications().length === 0) {
              <div style="padding: 2.5rem 1rem; text-align: center;">
                <div style="font-size: 2.25rem; margin-bottom: 8px;" class="animate-float">🔔</div>
                <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-secondary);">All caught up!</p>
                <p style="font-size: 0.75rem; margin-top: 4px; color: var(--color-text-muted);">No new notifications</p>
              </div>
            } @else {
              <div style="max-height: 280px; overflow-y: auto;" class="scrollbar-thin">
                @for (notif of notifications(); track notif._id) {
                  <div class="nb-notif-row">
                    <div class="nb-notif-dot"
                      [style.background]="notif.isRead ? 'var(--color-border-strong)' : '#FF5C5C'"
                      [style.opacity]="notif.isRead ? '0.35' : '1'">
                    </div>
                    <div style="flex: 1; min-width: 0;">
                      <p style="font-size: 0.875rem; font-weight: 500; color: var(--color-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">{{ notif.title }}</p>
                      <p style="font-size: 0.75rem; margin-top: 2px; color: var(--color-text-muted); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">{{ notif.message }}</p>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>

      <!-- User menu -->
      <div class="relative" style="flex-shrink: 0;">
        <button class="nb-avatar-btn" [class.nb-open]="showUserMenu()" type="button" (click)="toggleUserMenu()">
          <div class="nb-avatar-ring">
            <div class="nb-avatar-inner" [style.background]="avatarGradient()">{{ userInitial() }}</div>
          </div>
          <span class="nb-avatar-name hidden sm:block">{{ userName() }}</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
            class="nb-chevron" [class.nb-open]="showUserMenu()">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>

        @if (showUserMenu()) {
          <div class="nb-panel" style="width: 224px; padding: 4px 0;" (click)="$event.stopPropagation()">
            <!-- Profile header -->
            <div style="padding: 0.875rem 1rem; border-bottom: 1px solid var(--color-border); margin-bottom: 4px; display: flex; align-items: center; gap: 0.75rem;">
              <div class="nb-up-ring">
                <div class="nb-up-inner" [style.background]="avatarGradient()">{{ userInitial() }}</div>
              </div>
              <div style="min-width: 0; flex: 1;">
                <div style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ userName() }}</div>
                <div style="font-size: 0.6875rem; color: var(--color-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 1px;">{{ userEmail() }}</div>
              </div>
            </div>

            <a routerLink="/settings" class="nb-menu-item" (click)="showUserMenu.set(false)">
              <span class="nb-menu-icon">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--color-text-secondary);">
                  <circle cx="12" cy="12" r="3"/>
                  <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
                </svg>
              </span>
              Settings
            </a>

            <div class="nb-menu-sep"></div>

            <button class="nb-menu-item nb-danger" type="button" (click)="signOut()">
              <span class="nb-menu-icon">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #EF4444;">
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
                  <polyline points="16 17 21 12 16 7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
              </span>
              Sign Out
            </button>
          </div>
        }
      </div>
    </header>

    @if (showUserMenu() || showNotifications()) {
      <div style="position: fixed; inset: 0; z-index: 9;" (click)="closeAll()"></div>
    }

    <!-- ── Global command palette / search modal ── -->
    @if (showSearch()) {
      <div class="fixed inset-0 flex items-start justify-center pt-14 px-4"
        style="z-index: 9999; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);"
        (click)="closeSearch()">

        <div class="w-full max-w-lg rounded-2xl overflow-hidden animate-scale-in"
          style="background: var(--color-surface); border: 1px solid var(--color-border);
                 box-shadow: 0 24px 64px rgba(0,0,0,0.4);"
          (click)="$event.stopPropagation()">

          <!-- Input row -->
          <div class="flex items-center gap-3 px-4" style="border-bottom: 1px solid var(--color-border);">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
              stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"
              style="color: var(--color-text-muted);">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              #searchInputEl
              id="global-search-input"
              type="text"
              placeholder="Search or type a command..."
              class="flex-1 bg-transparent outline-none py-4 text-sm"
              style="color: var(--color-text-primary);"
              [value]="searchQuery()"
              (input)="onSearchInput(searchInputEl.value)"
              (keydown)="onPaletteKeydown($event)"
            />
            @if (searchQuery().length > 0) {
              <button type="button" (click)="clearSearch()"
                class="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors duration-150"
                style="background: var(--color-border); color: var(--color-text-muted);"
                onmouseenter="this.style.background='rgba(220,38,38,0.1)'; this.style.color='#DC2626'"
                onmouseleave="this.style.background='var(--color-border)'; this.style.color='var(--color-text-muted)'">
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            } @else {
              <kbd class="flex-shrink-0 flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold"
                style="background: var(--color-border); color: var(--color-text-muted);">
                Esc
              </kbd>
            }
          </div>

          <!-- Body -->
          <div style="max-height: 480px; overflow-y: auto;" class="scrollbar-thin">

            @if (isSearching()) {
              <div class="flex items-center justify-center gap-3 py-10">
                <div class="w-4 h-4 rounded-full border-2 animate-spin flex-shrink-0"
                  style="border-color: rgba(255,92,92,0.3); border-top-color: #FF5C5C;"></div>
                <span style="font-size: 0.8125rem; color: var(--color-text-muted);">Searching…</span>
              </div>

            } @else if (searchQuery().trim().length === 0) {
              <div class="px-4 pt-4 pb-2">
                <div class="flex items-center gap-2 mb-3">
                  <span class="text-sm">⚡</span>
                  <span class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted); letter-spacing: 0.07em;">Quick Actions</span>
                </div>

                <div class="grid grid-cols-3 gap-2 mb-4">
                  @for (cmd of quickActions; track cmd.id) {
                    <button type="button"
                      class="flex flex-col items-center justify-center gap-1.5 rounded-xl transition-all duration-150"
                      style="height: 56px; padding: 8px 4px; background: var(--color-bg-secondary); border: 1px solid var(--color-border);"
                      (click)="executeCommand(cmd)"
                      [attr.data-cmd-id]="cmd.id"
                      onmouseenter="this.style.borderColor='var(--color-border-strong)'; this.style.background='var(--color-bg)'; this.style.transform='translateY(-1px)';"
                      onmouseleave="this.style.borderColor='var(--color-border)'; this.style.background='var(--color-bg-secondary)'; this.style.transform='';">
                      <div class="w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0" [style.background]="cmd.color + '20'">
                        {{ cmd.icon }}
                      </div>
                      <span class="text-[11px] font-semibold text-center leading-tight" style="color: var(--color-text-secondary);">
                        {{ cmd.label }}
                      </span>
                    </button>
                  }
                </div>

                <div class="h-px mb-3" style="background: var(--color-border);"></div>

                <div class="flex items-center gap-2 mb-2">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                    stroke-linecap="round" stroke-linejoin="round" style="color: var(--color-text-muted);">
                    <circle cx="12" cy="12" r="10"/>
                    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
                  </svg>
                  <span class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted); letter-spacing: 0.07em;">Navigation</span>
                </div>

                <div class="flex flex-col pb-2">
                  @for (cmd of navCommands; track cmd.id) {
                    <button type="button"
                      class="flex items-center gap-3 px-2 py-2 rounded-xl transition-all duration-100 text-left"
                      (click)="executeCommand(cmd)"
                      onmouseenter="this.style.background='var(--color-bg-secondary)'"
                      onmouseleave="this.style.background=''">
                      <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0" [style.background]="cmd.color + '18'">
                        {{ cmd.icon }}
                      </div>
                      <div class="flex-1 min-w-0">
                        <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ cmd.label }}</span>
                        @if (cmd.alias && cmd.alias.length > 0) {
                          <div class="flex flex-wrap gap-1 mt-0.5">
                            @for (a of cmd.alias!.slice(0, 3); track a) {
                              <span class="text-[10px] px-1 py-0 rounded" style="background: var(--color-border); color: var(--color-text-muted);">{{ a }}</span>
                            }
                          </div>
                        }
                      </div>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0" style="color: var(--color-text-muted);">
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                    </button>
                  }
                </div>
              </div>

            } @else {
              @if (matchedCommands().length > 0) {
                <div class="px-4 pt-3 pb-1">
                  <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: var(--color-text-muted); letter-spacing: 0.07em;">Commands</p>
                  <div class="flex flex-col gap-0.5">
                    @for (cmd of matchedCommands(); track cmd.id) {
                      <button type="button"
                        class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-100 text-left"
                        (click)="executeCommand(cmd)"
                        onmouseenter="this.style.background='var(--color-bg-secondary)'"
                        onmouseleave="this.style.background=''">
                        <div class="w-9 h-9 rounded-xl flex items-center justify-center text-base flex-shrink-0" [style.background]="cmd.color + '20'">{{ cmd.icon }}</div>
                        <div class="flex-1 min-w-0">
                          <p class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ cmd.label }}</p>
                          @if (cmd.description) {
                            <p class="text-xs truncate" style="color: var(--color-text-muted);">{{ cmd.description }}</p>
                          }
                        </div>
                        <div class="flex items-center gap-1.5 flex-shrink-0">
                          @if (cmd.shortcut) {
                            <kbd class="px-1.5 py-0.5 rounded text-[9px] font-bold" style="background: var(--color-border); color: var(--color-text-muted);">{{ cmd.shortcut }}</kbd>
                          }
                          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold"
                            [style.background]="cmd.type === 'action' ? '#f59e0b20' : '#6366f120'"
                            [style.color]="cmd.type === 'action' ? '#d97706' : '#6366f1'">
                            {{ cmd.type === 'action' ? 'Command' : 'Page' }}
                          </span>
                        </div>
                      </button>
                    }
                  </div>
                </div>
                @if (searchResults().length > 0) {
                  <div class="mx-4 h-px my-1" style="background: var(--color-border);"></div>
                }
              }

              @if (searchResults().length > 0) {
                <div class="px-4 pt-2 pb-1">
                  <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: var(--color-text-muted); letter-spacing: 0.07em;">Results</p>
                </div>
                <div class="pb-1.5">
                  @for (result of searchResults(); track result.id) {
                    <button type="button"
                      class="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100"
                      onmouseenter="this.style.background='var(--color-bg-secondary)'"
                      onmouseleave="this.style.background=''"
                      (click)="navigateTo(result.route)">
                      <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-base" [style.background]="result.badgeColor + '18'">{{ result.icon }}</div>
                      <div class="flex-1 min-w-0">
                        <p class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ result.title }}</p>
                        <p class="text-xs truncate" style="color: var(--color-text-muted);">{{ result.subtitle }}</p>
                      </div>
                      <div class="flex flex-col items-end gap-1 flex-shrink-0">
                        <span class="text-sm font-bold tabular" [style.color]="result.badgeColor">₹{{ result.formattedAmount }}</span>
                        <span class="px-1.5 py-0.5 rounded text-[9px] font-bold" [style.background]="result.badgeColor + '18'" [style.color]="result.badgeColor">{{ result.badge }}</span>
                      </div>
                    </button>
                  }
                </div>
              }

              @if (matchedCommands().length === 0 && searchResults().length === 0 && searchQuery().trim().length >= 2) {
                <div class="py-10 text-center px-4">
                  <div style="font-size: 2.25rem; margin-bottom: 8px;">🔍</div>
                  <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-secondary);">No results for "{{ searchQuery() }}"</p>
                  <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">Try a different keyword or command</p>
                </div>
              }

              @if (searchQuery().trim().length < 2 && matchedCommands().length === 0) {
                <div class="py-6 text-center px-4">
                  <p style="font-size: 0.8125rem; color: var(--color-text-muted);">Keep typing to search…</p>
                </div>
              }
            }
          </div>

          <!-- Footer -->
          <div class="flex items-center gap-3 px-4 py-2.5" style="border-top: 1px solid var(--color-border); background: var(--color-bg-secondary);">
            <div class="flex items-center gap-1.5">
              <kbd class="px-1.5 py-0.5 rounded text-[9px] font-semibold" style="background: var(--color-border); color: var(--color-text-muted);">↑↓</kbd>
              <span class="text-[10px]" style="color: var(--color-text-muted);">navigate</span>
            </div>
            <div class="flex items-center gap-1.5">
              <kbd class="px-1.5 py-0.5 rounded text-[9px] font-semibold" style="background: var(--color-border); color: var(--color-text-muted);">↵</kbd>
              <span class="text-[10px]" style="color: var(--color-text-muted);">select</span>
            </div>
            <div class="flex items-center gap-1.5">
              <kbd class="px-1.5 py-0.5 rounded text-[9px] font-semibold" style="background: var(--color-border); color: var(--color-text-muted);">Esc</kbd>
              <span class="text-[10px]" style="color: var(--color-text-muted);">close</span>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class NavbarComponent {
  private readonly authService    = inject(AuthService);
  private readonly expenseService = inject(ExpenseService);
  private readonly incomeService  = inject(IncomeService);
  private readonly goalService    = inject(GoalService);
  private readonly router         = inject(Router);

  readonly notificationService = inject(NotificationService);
  readonly themeService        = inject(ThemeService);
  readonly menuClick           = output<void>();

  readonly showUserMenu      = signal(false);
  readonly showNotifications = signal(false);
  readonly notifications     = signal<Array<{ _id: string; title: string; message: string; isRead: boolean }>>([]);

  readonly showSearch    = signal(false);
  readonly searchQuery   = signal('');
  readonly isSearching   = signal(false);
  readonly searchResults = signal<SearchResult[]>([]);

  // ── Command palette data ─────────────────────────────────

  readonly quickActions: PaletteCommand[] = [
    { id: 'add-expense',      label: 'Add Expense',      icon: '💸', color: '#FF5C5C', route: ['/expenses/new'],      shortcut: 'E',   description: 'Record a new expense',         type: 'action' },
    { id: 'add-income',       label: 'Add Income',       icon: '💰', color: '#10b981', route: ['/income/new'],        shortcut: 'I',   description: 'Record income received',        type: 'action' },
    { id: 'add-budget',       label: 'Create Budget',    icon: '🎯', color: '#6366f1', route: ['/budgets/new'],       shortcut: 'B',   description: 'Set a spending budget',         type: 'action' },
    { id: 'add-goal',         label: 'Add Savings Goal', icon: '⭐', color: '#f59e0b', route: ['/goals/new'],         shortcut: 'G',   description: 'Create a new savings target',   type: 'action' },
    { id: 'add-subscription', label: 'Add Subscription', icon: '🔄', color: '#ec4899', route: ['/subscriptions/new'], shortcut: null,  description: 'Track a recurring payment',     type: 'action' },
    { id: 'toggle-theme',     label: 'Toggle Dark Mode', icon: '🌙', color: '#8b5cf6', route: null,                   shortcut: null,  description: 'Switch between light and dark', type: 'action' },
  ];

  readonly navCommands: PaletteCommand[] = [
    { id: 'go-dashboard',     label: 'Dashboard',              icon: '📊', color: '#FF5C5C', route: ['/dashboard'],      alias: ['home', 'overview'],                           type: 'nav' },
    { id: 'go-expenses',      label: 'Expenses',               icon: '💸', color: '#ef4444', route: ['/expenses'],       alias: ['spending', 'transactions'],                   type: 'nav' },
    { id: 'go-income',        label: 'Income',                 icon: '💰', color: '#10b981', route: ['/income'],         alias: ['earnings', 'salary'],                         type: 'nav' },
    { id: 'go-budgets',       label: 'Budgets',                icon: '🎯', color: '#6366f1', route: ['/budgets'],        alias: ['limits', 'allocation'],                       type: 'nav' },
    { id: 'go-goals',         label: 'Goals',                  icon: '⭐', color: '#f59e0b', route: ['/goals'],          alias: ['targets', 'savings'],                         type: 'nav' },
    { id: 'go-subscriptions', label: 'Subscriptions',          icon: '🔄', color: '#ec4899', route: ['/subscriptions'],  alias: ['recurring', 'bills'],                         type: 'nav' },
    { id: 'go-analytics',     label: 'Analytics',              icon: '📈', color: '#0ea5e9', route: ['/analytics'],      alias: ['charts', 'insights', 'stats'],                type: 'nav' },
    { id: 'go-behavioral',    label: 'Behavioral Finance',     icon: '🧠', color: '#8b5cf6', route: ['/behavioral'],     alias: ['behavior', 'psychology', 'mood', 'dopamine'], type: 'nav' },
    { id: 'go-simulator',     label: 'What-If Simulator',      icon: '🔮', color: '#10b981', route: ['/simulator'],      alias: ['simulate', 'what if', 'scenario', 'future'],  type: 'nav' },
    { id: 'go-heatmap',       label: 'Spending Heatmap',       icon: '📅', color: '#8b5cf6', route: ['/heatmap'],        alias: ['heatmap', 'calendar', 'grid'],                type: 'nav' },
    { id: 'go-replay',        label: 'Financial Replay',       icon: '🎬', color: '#f43f5e', route: ['/replay'],         alias: ['replay', 'wrapped', 'monthly recap'],         type: 'nav' },
    { id: 'go-reports',       label: 'Reports',                icon: '📋', color: '#64748b', route: ['/reports'],        alias: ['export', 'summary'],                          type: 'nav' },
    { id: 'go-ai-copilot',    label: 'AI Copilot',             icon: '🤖', color: '#8b5cf6', route: ['/ai-copilot'],     alias: ['ai', 'assistant', 'insights'],                type: 'nav' },
    { id: 'go-timeline',      label: 'Timeline',               icon: '🗓️', color: '#06b6d4', route: ['/timeline'],       alias: ['calendar', 'history'],                        type: 'nav' },
    { id: 'go-activity',      label: 'Activity Feed',          icon: '⚡', color: '#f97316', route: ['/activity'],       alias: ['feed', 'recent'],                             type: 'nav' },
    { id: 'go-achievements',  label: 'Achievements',           icon: '🏆', color: '#f59e0b', route: ['/gamification'],   alias: ['badges', 'rewards', 'streaks'],               type: 'nav' },
    { id: 'go-today',         label: 'Today View',             icon: '☀️', color: '#FF5C5C', route: ['/today'],          alias: ['today', 'daily', 'now'],                      type: 'nav' },
    { id: 'go-challenges',    label: 'Challenges',             icon: '🏅', color: '#10b981', route: ['/challenges'],     alias: ['challenge', 'habits', 'streak'],               type: 'nav' },
    { id: 'go-pulse',         label: 'Financial Pulse',        icon: '💓', color: '#FF5C5C', route: ['/pulse'],          alias: ['pulse', 'velocity', 'state', 'momentum', 'pressure', 'runway'], type: 'nav' },
    { id: 'go-afford',        label: 'Can I Afford This?',     icon: '🤔', color: '#f59e0b', route: ['/afford'],         alias: ['afford', 'can i', 'afford this', 'buy', 'purchase'], type: 'nav' },
    { id: 'go-focus',         label: 'Focus Session',          icon: '🧘', color: '#8b5cf6', route: ['/focus'],          alias: ['focus', 'session', 'review', 'mindful', 'zen'], type: 'nav' },
    { id: 'go-settings',      label: 'Settings',               icon: '⚙️', color: '#64748b', route: ['/settings'],       alias: ['preferences', 'account'],                     type: 'nav' },
  ];

  private get allCommands(): PaletteCommand[] {
    return [...this.quickActions, ...this.navCommands];
  }

  readonly matchedCommands = computed<PaletteCommand[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (q.length === 0) return [];
    return this.allCommands.filter(cmd => {
      if (cmd.label.toLowerCase().includes(q)) return true;
      if (cmd.description?.toLowerCase().includes(q)) return true;
      if (cmd.alias?.some(a => a.toLowerCase().includes(q))) return true;
      return false;
    });
  });

  // ── Keyboard arrow navigation state ──────────────────────
  private activeIndex = -1;

  private searchTimeout: ReturnType<typeof setTimeout> | null = null;

  readonly currentDate = computed(() =>
    new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  );

  readonly avatarGradient = computed(() => {
    const name = this.authService.currentUser()?.name ?? '';
    const gradients = [
      'linear-gradient(135deg, #FF5C5C, #FF3B30)',
      'linear-gradient(135deg, #10b981, #047857)',
      'linear-gradient(135deg, #8b5cf6, #6d28d9)',
      'linear-gradient(135deg, #f59e0b, #d97706)',
      'linear-gradient(135deg, #ec4899, #be185d)',
    ];
    return gradients[name.charCodeAt(0) % gradients.length];
  });

  userName():    string { return this.authService.currentUser()?.name ?? 'User'; }
  userEmail():   string { return this.authService.currentUser()?.email ?? '';    }
  userInitial(): string { return (this.authService.currentUser()?.name ?? 'U')[0].toUpperCase(); }

  // ── Keyboard shortcut ─────────────────────────────────────

  @HostListener('document:keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      if (this.showSearch()) { this.closeSearch(); } else { this.openSearch(); }
    }
    if (e.key === 'Escape' && this.showSearch()) {
      this.closeSearch();
    }
  }

  onPaletteKeydown(e: KeyboardEvent): void {
    const items = this.getFocusableItems();
    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.activeIndex = (this.activeIndex + 1) % items.length;
      (items[this.activeIndex] as HTMLElement)?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activeIndex = (this.activeIndex - 1 + items.length) % items.length;
      (items[this.activeIndex] as HTMLElement)?.focus();
    } else if (e.key === 'Enter' && this.activeIndex >= 0) {
      e.preventDefault();
      (items[this.activeIndex] as HTMLElement)?.click();
    }
  }

  private getFocusableItems(): Element[] {
    const modal = document.querySelector('[id="global-search-input"]')?.closest('.rounded-2xl');
    if (!modal) return [];
    return Array.from(modal.querySelectorAll('button[data-cmd-id], button[type="button"]:not([data-clear])'));
  }

  // ── Search ────────────────────────────────────────────────

  openSearch(): void {
    this.showSearch.set(true);
    this.showUserMenu.set(false);
    this.showNotifications.set(false);
    this.activeIndex = -1;
    setTimeout(() => {
      (document.getElementById('global-search-input') as HTMLInputElement | null)?.focus();
    }, 30);
  }

  closeSearch(): void {
    this.showSearch.set(false);
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.activeIndex = -1;
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.activeIndex = -1;
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    (document.getElementById('global-search-input') as HTMLInputElement | null)?.focus();
  }

  onSearchInput(q: string): void {
    this.searchQuery.set(q);
    this.activeIndex = -1;
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    if (q.trim().length < 2) {
      this.searchResults.set([]);
      return;
    }
    this.searchTimeout = setTimeout(() => this.runSearch(q.trim()), 350);
  }

  private runSearch(q: string): void {
    this.isSearching.set(true);

    forkJoin({
      expenses: this.expenseService.getExpenses({ search: q, limit: 4 }).pipe(
        map(r => r.items.map(e => ({
          id:              e._id,
          title:           e.title,
          subtitle:        new Date(e.transactionDate + 'T00:00:00')
                             .toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          type:            'expense' as const,
          badge:           'Expense',
          badgeColor:      '#FF5C5C',
          route:           ['/expenses', e._id, 'edit'],
          formattedAmount: new Intl.NumberFormat('en-IN').format(e.amount),
          icon:            '💸',
        }))),
        catchError(() => of([] as SearchResult[])),
      ),
      income: this.incomeService.getIncomes({ search: q, limit: 4 }).pipe(
        map(r => r.items.map(i => ({
          id:              i._id,
          title:           i.title,
          subtitle:        new Date(i.transactionDate + 'T00:00:00')
                             .toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          type:            'income' as const,
          badge:           'Income',
          badgeColor:      '#10b981',
          route:           ['/income', i._id, 'edit'],
          formattedAmount: new Intl.NumberFormat('en-IN').format(i.amount),
          icon:            '💰',
        }))),
        catchError(() => of([] as SearchResult[])),
      ),
      goals: this.goalService.getGoals().pipe(
        map(goals => goals
          .filter(g => g.title.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 4)
          .map(g => ({
            id:              g._id,
            title:           g.title,
            subtitle:        `${Math.round((g.currentAmount / g.targetAmount) * 100)}% of ₹${new Intl.NumberFormat('en-IN').format(g.targetAmount)}`,
            type:            'goal' as const,
            badge:           'Goal',
            badgeColor:      '#0ea5e9',
            route:           ['/goals', g._id, 'edit'],
            formattedAmount: new Intl.NumberFormat('en-IN').format(g.targetAmount),
            icon:            g.icon ?? '🎯',
          }))
        ),
        catchError(() => of([] as SearchResult[])),
      ),
    }).subscribe({
      next: r => {
        this.searchResults.set([...r.expenses, ...r.income, ...r.goals]);
        this.isSearching.set(false);
      },
      error: () => this.isSearching.set(false),
    });
  }

  navigateTo(route: string[]): void {
    void this.router.navigate(route);
    this.closeSearch();
  }

  executeCommand(cmd: PaletteCommand): void {
    if (cmd.id === 'toggle-theme') {
      this.themeService.toggle();
      this.closeSearch();
      return;
    }
    if (cmd.route) {
      void this.router.navigate(cmd.route);
    }
    this.closeSearch();
  }

  // ── Notifications ─────────────────────────────────────────

  toggleNotifications(): void {
    this.showNotifications.update(v => !v);
    this.showUserMenu.set(false);
    if (this.showNotifications()) this.loadNotifications();
  }

  loadNotifications(): void {
    this.notificationService.getNotifications({ page: 1 }).subscribe({
      next: data => this.notifications.set(data.items as Array<{ _id: string; title: string; message: string; isRead: boolean }>),
      error: () => { /* silent */ },
    });
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => this.notifications.update(items => items.map(n => ({ ...n, isRead: true }))),
      error: () => { /* silent */ },
    });
  }

  // ── User menu ─────────────────────────────────────────────

  toggleUserMenu(): void {
    this.showUserMenu.update(v => !v);
    this.showNotifications.set(false);
  }

  closeAll(): void {
    this.showUserMenu.set(false);
    this.showNotifications.set(false);
  }

  signOut(): void { this.authService.logout(); }
}
