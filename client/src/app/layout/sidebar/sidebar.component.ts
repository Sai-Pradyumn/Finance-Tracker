import {
  Component, inject, input, output, computed, signal, HostListener, ElementRef, ViewChild, OnInit,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import {
  WorkspaceNavService, ALL_SECTIONS, NavSection,
} from '../../core/services/workspace-nav.service';
import { BookmarkService } from '../../core/services/bookmark.service';
import { GlobalSearchComponent } from '../../shared/components/global-search/global-search.component';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, FormsModule, NgTemplateOutlet, GlobalSearchComponent],
  template: `
    <aside
      class="ws-sidebar flex flex-col h-full z-30 flex-shrink-0 relative"
      [class.ws-sidebar--collapsed]="isCollapsed()"
      [style.width]="isCollapsed() ? '64px' : '260px'"
    >

      <!-- ══ Brand Header ══ -->
      <div class="ws-brand" [class.ws-brand--collapsed]="isCollapsed()">
        <div class="ws-brand-badge">
          <span>FT</span>
        </div>
        @if (!isCollapsed()) {
          <div class="ws-brand-text animate-fade-in">
            <span class="ws-brand-name">Finance<span class="ws-brand-accent">Tracker</span></span>
            <span class="ws-brand-sub">Financial OS · Workspace</span>
          </div>
        }
      </div>

      <!-- ══ Search ══ -->
      @if (!isCollapsed()) {
        <div class="ws-search-wrap animate-fade-in">
          <div class="ws-search" [class.ws-search--active]="wn.searchQuery()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
              stroke-linecap="round" stroke-linejoin="round" class="ws-search__icon">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              #searchInput
              type="text"
              class="ws-search__input"
              placeholder="Search workspace…"
              [ngModel]="wn.searchQuery()"
              (ngModelChange)="wn.searchQuery.set($event)"
              autocomplete="off"
            />
            @if (wn.searchQuery()) {
              <button class="ws-search__clear" (click)="wn.searchQuery.set('')" type="button">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            }
          </div>
          @if (!wn.searchQuery()) {
            <kbd class="ws-search__kbd" title="Press / to focus">/</kbd>
          }
        </div>
        <div class="ws-global-search animate-fade-in">
          <app-global-search />
        </div>
      }

      <!-- ══ Navigation ══ -->
      <nav class="ws-nav" [class.ws-nav--collapsed]="isCollapsed()">

        <!-- Search results mode -->
        @if (wn.filteredItems()) {
          <div class="ws-results-label animate-fade-in">
            <span>{{ wn.filteredItems()!.length }} result{{ wn.filteredItems()!.length !== 1 ? 's' : '' }}</span>
          </div>
          @if (wn.filteredItems()!.length === 0) {
            <div class="ws-empty-search animate-fade-in">
              <span style="font-size:1.75rem;">🔍</span>
              <p>No pages found</p>
            </div>
          } @else {
            @for (item of wn.filteredItems()!; track item.route) {
              <ng-container *ngTemplateOutlet="navItemTpl; context: { item, color: wn.getSectionColor(item.route) }"></ng-container>
            }
          }

        } @else {
          <!-- Normal nav mode -->

          <!-- Core items (no header) -->
          @for (item of coreSectionItems; track item.route) {
            <ng-container *ngTemplateOutlet="navItemTpl; context: { item, color: '#FF5C5C' }"></ng-container>
          }

          @if (!isCollapsed()) {

            <!-- Recently Accessed -->
            @if (wn.recentRoutes().length > 0) {
              <div class="ws-section-header" (click)="wn.showRecents.set(!wn.showRecents())">
                <div class="ws-section-header-left">
                  <span class="ws-section-dot" style="background: #94a3b8;"></span>
                  <span class="ws-section-label">Recently Accessed</span>
                </div>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
                  class="ws-chevron" [class.ws-chevron--open]="wn.showRecents()">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </div>
              <div class="ws-collapsible-body" [class.ws-collapsible-body--closed]="!wn.showRecents()">
                @for (recent of wn.recentRoutes().slice(0, 5); track recent.route) {
                  <a [routerLink]="recent.route" routerLinkActive="ws-link--active"
                    class="ws-link ws-link--recent animate-fade-in"
                    [title]="recent.label">
                    <span class="ws-active-bar" style="--item-color: #FF5C5C;"></span>
                    <span class="ws-link__emoji-wrap">{{ recent.emoji }}</span>
                    <span class="ws-link__label">{{ recent.label }}</span>
                    <span class="ws-link__time">{{ wn.relativeTime(recent.ts) }}</span>
                  </a>
                }
              </div>
            }

            <!-- Favorites -->
            @if (wn.favoriteItems().length > 0) {
              <div class="ws-section-header" (click)="wn.showFavorites.set(!wn.showFavorites())">
                <div class="ws-section-header-left">
                  <span class="ws-section-dot" style="background: #f59e0b;"></span>
                  <span class="ws-section-label">Favorites</span>
                </div>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
                  class="ws-chevron" [class.ws-chevron--open]="wn.showFavorites()">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </div>
              <div class="ws-collapsible-body" [class.ws-collapsible-body--closed]="!wn.showFavorites()">
                @for (item of wn.favoriteItems(); track item.route) {
                  <ng-container *ngTemplateOutlet="navItemTpl; context: { item, color: wn.getSectionColor(item.route) }"></ng-container>
                }
              </div>
            }

            <!-- Bookmarks -->
            @if (bookmarkSvc.count() > 0) {
              <div class="ws-section-header" (click)="wn.showBookmarks.set(!wn.showBookmarks())">
                <div class="ws-section-header-left">
                  <span class="ws-section-dot" style="background: #f59e0b;"></span>
                  <span class="ws-section-label">
                    Bookmarks
                    <span class="ws-bookmark-count">{{ bookmarkSvc.count() }}</span>
                  </span>
                </div>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
                  class="ws-chevron" [class.ws-chevron--open]="wn.showBookmarks()">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </div>
              <div class="ws-collapsible-body" [class.ws-collapsible-body--closed]="!wn.showBookmarks()">
                @for (bm of bookmarkSvc.bookmarks().slice(0, 5); track bm.id + bm.type) {
                  <div class="ws-bookmark-item animate-fade-in">
                    <span class="ws-link__emoji-wrap">{{ bookmarkSvc.emojiFor(bm.type) }}</span>
                    <span class="ws-bookmark-label">{{ bm.label }}</span>
                    <button class="ws-bookmark-remove" (click)="bookmarkSvc.remove(bm.type, bm.id)" title="Remove">
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
                        stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                }
                @if (bookmarkSvc.count() > 5) {
                  <a routerLink="/bookmarks" class="ws-link ws-link--more animate-fade-in">
                    <span class="ws-active-bar" style="--item-color: #f59e0b;"></span>
                    <span style="font-size:0.75rem; color: var(--color-text-muted); padding-left: 28px;">
                      +{{ bookmarkSvc.count() - 5 }} more — View all
                    </span>
                  </a>
                } @else {
                  <a routerLink="/bookmarks" class="ws-link ws-link--more animate-fade-in">
                    <span class="ws-active-bar" style="--item-color: #f59e0b;"></span>
                    <span style="font-size:0.75rem; color: var(--color-text-muted); padding-left: 28px;">
                      View all bookmarks
                    </span>
                  </a>
                }
              </div>
            }

            <!-- ── Main Sections ── -->
            @for (section of nonCoreSections; track section.id) {
              <div class="ws-section-header" [class.ws-section-header--open]="!wn.isSectionCollapsed(section.id)"
                (click)="wn.toggleSection(section.id)">
                <div class="ws-section-header-left">
                  <span class="ws-section-dot" [style.background]="section.color ?? '#FF5C5C'"></span>
                  <span class="ws-section-label">{{ section.label }}</span>
                </div>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
                  class="ws-chevron" [class.ws-chevron--open]="!wn.isSectionCollapsed(section.id)">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </div>
              <div class="ws-collapsible-body" [class.ws-collapsible-body--closed]="wn.isSectionCollapsed(section.id)">
                @for (item of section.items; track item.route) {
                  <ng-container *ngTemplateOutlet="navItemTpl; context: { item, color: section.color ?? '#FF5C5C' }"></ng-container>
                }
              </div>
            }

            <!-- Settings at bottom -->
            <div class="ws-bottom-divider"></div>
            <a routerLink="/settings" routerLinkActive="ws-link--active" class="ws-link" title="Settings">
              <span class="ws-active-bar" style="--item-color: #64748b;"></span>
              <span class="ws-link__emoji-wrap">⚙️</span>
              <span class="ws-link__label animate-fade-in">Settings</span>
            </a>

          } @else {
            <!-- Collapsed: icon-only -->
            @for (section of nonCoreSections; track section.id) {
              <div class="ws-collapsed-divider" [style.background]="(section.color ?? '#FF5C5C') + '22'"></div>
              @for (item of section.items; track item.route) {
                <a [routerLink]="item.route" routerLinkActive="ws-link--active"
                  class="ws-link ws-link--icon-only" [title]="item.label">
                  <span class="ws-active-bar" [style.--item-color]="section.color ?? '#FF5C5C'"></span>
                  <span class="ws-link__emoji-wrap">{{ item.emoji }}</span>
                </a>
              }
            }
            <div class="ws-collapsed-divider"></div>
            <a routerLink="/settings" routerLinkActive="ws-link--active"
              class="ws-link ws-link--icon-only" title="Settings">
              <span class="ws-active-bar" style="--item-color: #64748b;"></span>
              <span class="ws-link__emoji-wrap">⚙️</span>
            </a>
          }

        }
      </nav>

      <!-- ══ User Profile Footer ══ -->
      <div class="ws-profile" [class.ws-profile--collapsed]="isCollapsed()">
        @if (!isCollapsed()) {
          <div class="ws-profile__card animate-fade-in">
            <div class="ws-avatar-ring" [style.background]="avatarRing()">
              <div class="ws-avatar-ring__inner">
                @if (resolvedAvatarUrl()) {
                  <img [src]="resolvedAvatarUrl()!" alt="avatar" style="width:100%;height:100%;object-fit:cover;" />
                } @else if (builtinEmoji()) {
                  <span style="font-size:1.125rem;line-height:1;">{{ builtinEmoji() }}</span>
                } @else {
                  <span style="font-size:0.75rem;font-weight:700;color:#fff;">{{ userInitial() }}</span>
                }
              </div>
              <span class="ws-status-dot"></span>
            </div>
            <div class="ws-profile__info">
              <div class="ws-profile__name">{{ userName() }}</div>
              <div class="ws-profile__email">{{ userEmail() }}</div>
            </div>
            <button class="ws-signout-btn" (click)="authService.logout()" title="Sign Out">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        } @else {
          <div class="ws-avatar-ring ws-avatar-ring--sm mx-auto" [style.background]="avatarRing()" [title]="userName()">
            <div class="ws-avatar-ring__inner ws-avatar-ring__inner--sm">
              @if (builtinEmoji()) {
                <span style="font-size:0.875rem;line-height:1;">{{ builtinEmoji() }}</span>
              } @else if (resolvedAvatarUrl()) {
                <img [src]="resolvedAvatarUrl()!" alt="avatar" style="width:100%;height:100%;object-fit:cover;" />
              } @else {
                <span style="font-size:0.6875rem;font-weight:700;color:#fff;">{{ userInitial() }}</span>
              }
            </div>
            <span class="ws-status-dot"></span>
          </div>
        }
      </div>

      <!-- ══ Collapse Toggle ══ -->
      <button class="ws-collapse-btn" (click)="toggleCollapse.emit()"
        [title]="isCollapsed() ? 'Expand sidebar' : 'Collapse sidebar'">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
          [style.transform]="isCollapsed() ? 'rotate(180deg)' : 'rotate(0deg)'"
          style="transition: transform 0.3s ease;">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>

    </aside>

    <!-- ══ Nav Item Template ══ -->
    <ng-template #navItemTpl let-item="item" let-color="color">
      <a [routerLink]="item.route" routerLinkActive="ws-link--active"
        class="ws-link"
        [class.ws-link--icon-only]="isCollapsed()"
        [title]="item.label"
        [style.--item-color]="color"
        (mouseenter)="hoveredRoute.set(item.route)"
        (mouseleave)="hoveredRoute.set(null)">

        <!-- Left active indicator bar -->
        <span class="ws-active-bar"></span>

        <!-- Emoji in a small container that tints on active -->
        <span class="ws-link__emoji-wrap">{{ item.emoji }}</span>

        @if (!isCollapsed()) {
          <span class="ws-link__label animate-fade-in">{{ item.label }}</span>
          @if (item.badge) {
            <span class="ws-link__badge" [style.background]="item.badgeColor ?? '#FF5C5C'">
              {{ item.badge }}
            </span>
          }
          <!-- Favorite star -->
          <button class="ws-star-btn"
            [class.ws-star-btn--active]="wn.isFavorite(item.route)"
            [class.ws-star-btn--visible]="hoveredRoute() === item.route || wn.isFavorite(item.route)"
            (click)="$event.preventDefault(); $event.stopPropagation(); wn.toggleFavorite(item.route)"
            [title]="wn.isFavorite(item.route) ? 'Remove from favorites' : 'Add to favorites'"
            type="button">
            <svg width="10" height="10" viewBox="0 0 24 24"
              [attr.fill]="wn.isFavorite(item.route) ? '#f59e0b' : 'none'"
              [attr.stroke]="wn.isFavorite(item.route) ? '#f59e0b' : 'currentColor'"
              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </button>
        }
      </a>
    </ng-template>

    <style>
      /* ══ SIDEBAR SHELL ══ */
      .ws-sidebar {
        background: var(--sidebar-bg);
        border-right: 1px solid var(--sidebar-border);
        transition: width 0.28s cubic-bezier(0.4, 0, 0.2, 1);
      }

      /* ══ BRAND ══ */
      .ws-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 14px 14px 13px;
        border-bottom: 1px solid var(--sidebar-border);
        flex-shrink: 0;
      }
      .ws-brand--collapsed {
        justify-content: center;
        padding: 14px 0 13px;
      }
      .ws-brand-badge {
        width: 32px; height: 32px;
        border-radius: 10px;
        background: linear-gradient(135deg, #FF5C5C 0%, #FF3B30 100%);
        box-shadow: 0 4px 14px rgba(255,92,92,0.4), 0 0 0 1px rgba(255,255,255,0.08) inset;
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0;
        font-weight: 800; font-size: 0.75rem; color: #fff;
        letter-spacing: -0.02em;
        transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s ease;
      }
      .ws-brand-badge:hover {
        transform: scale(1.08);
        box-shadow: 0 6px 20px rgba(255,92,92,0.55), 0 0 0 1px rgba(255,255,255,0.1) inset;
      }
      .ws-brand-name {
        font-family: 'Syne', sans-serif;
        font-weight: 700;
        font-size: 0.9375rem;
        color: var(--color-text-primary);
        letter-spacing: -0.025em;
        white-space: nowrap;
        display: block;
      }
      .ws-brand-accent {
        background: linear-gradient(135deg, #FF5C5C, #FF9494);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      .ws-brand-sub {
        font-size: 0.5625rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.09em;
        color: var(--color-text-muted);
        display: block;
        margin-top: 2px;
        white-space: nowrap;
      }

      /* ══ SEARCH ══ */
      .ws-search-wrap {
        padding: 10px 10px 4px;
        flex-shrink: 0;
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ws-search {
        flex: 1; display: flex; align-items: center; gap: 7px;
        padding: 7px 10px;
        border-radius: 10px;
        background: var(--color-bg);
        border: 1.5px solid var(--color-border);
        transition: border-color 0.18s ease, box-shadow 0.18s ease;
      }
      .ws-search--active,
      .ws-search:focus-within {
        border-color: rgba(255,92,92,0.5);
        box-shadow: 0 0 0 3px rgba(255,92,92,0.08);
      }
      .ws-search__icon { color: var(--color-text-muted); flex-shrink: 0; transition: color 0.15s; }
      .ws-search:focus-within .ws-search__icon { color: #FF5C5C; }
      .ws-search__input {
        flex: 1; background: transparent; border: none; outline: none;
        font-size: 0.8125rem; color: var(--color-text-primary);
        font-family: 'Inter', sans-serif; min-width: 0;
      }
      .ws-search__input::placeholder { color: var(--color-text-muted); }
      .ws-search__clear {
        color: var(--color-text-muted); background: none; border: none; cursor: pointer;
        padding: 2px; border-radius: 4px; display: flex;
        transition: color 0.15s, transform 0.15s;
      }
      .ws-search__clear:hover { color: #FF5C5C; transform: scale(1.2); }
      .ws-search__kbd {
        flex-shrink: 0; font-size: 0.625rem; font-weight: 600;
        color: var(--color-text-muted); background: var(--color-bg-secondary);
        border: 1px solid var(--color-border); border-radius: 5px;
        padding: 2px 5px; font-family: 'Inter', sans-serif;
      }
      .ws-global-search { padding: 0 10px 6px; }

      /* ══ NAV CONTAINER ══ */
      .ws-nav {
        flex: 1; overflow-y: auto; overflow-x: hidden;
        padding: 6px 8px 8px; scrollbar-width: none;
      }
      .ws-nav::-webkit-scrollbar { display: none; }
      .ws-nav--collapsed { padding: 6px 4px 8px; }

      /* ══ SECTION HEADERS ══ */
      .ws-section-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 14px 6px 5px; cursor: pointer; user-select: none;
        border-radius: 7px;
        transition: background 0.12s;
      }
      .ws-section-header:hover { background: rgba(255,255,255,0.025); }
      .ws-section-header-left {
        display: flex; align-items: center; gap: 7px;
      }
      .ws-section-dot {
        width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0;
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease;
      }
      .ws-section-header:hover .ws-section-dot {
        transform: scale(1.5);
      }
      .ws-section-header--open .ws-section-dot {
        box-shadow: 0 0 5px currentColor;
      }
      .ws-section-label {
        font-size: 0.625rem; font-weight: 700;
        text-transform: uppercase; letter-spacing: 0.1em;
        color: var(--color-text-muted);
        display: flex; align-items: center; gap: 5px;
        transition: color 0.15s;
      }
      .ws-section-header--open .ws-section-label {
        color: var(--color-text-secondary);
      }
      .ws-results-label {
        padding: 8px 6px 4px;
        font-size: 0.625rem; font-weight: 700;
        text-transform: uppercase; letter-spacing: 0.1em;
        color: var(--color-text-muted);
      }
      .ws-chevron {
        color: var(--color-text-muted); flex-shrink: 0;
        transition: transform 0.22s ease, color 0.15s;
        transform: rotate(-90deg);
      }
      .ws-chevron--open { transform: rotate(0deg); }
      .ws-section-header--open .ws-chevron { color: var(--color-text-secondary); }

      /* ══ COLLAPSIBLE BODY ══ */
      .ws-collapsible-body {
        max-height: 2000px; overflow: hidden;
        transition: max-height 0.32s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.22s ease;
        opacity: 1;
      }
      .ws-collapsible-body--closed { max-height: 0 !important; opacity: 0; }

      /* ══ NAV LINK ══ */
      .ws-link {
        display: flex; align-items: center; gap: 8px;
        padding: 6px 8px 6px 10px;
        border-radius: 9px;
        text-decoration: none;
        color: var(--color-text-secondary);
        font-size: 0.8125rem; font-weight: 500;
        margin-bottom: 1px;
        position: relative;
        cursor: pointer; width: 100%; min-height: 34px;
        transition: background 0.12s ease, color 0.12s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
        overflow: hidden;
      }
      .ws-link:hover:not(.ws-link--active) {
        background: rgba(255,92,92,0.06);
        color: var(--color-text-primary);
        transform: translateX(3px);
      }
      .ws-link--active {
        background: color-mix(in srgb, var(--item-color, #FF5C5C) 10%, transparent) !important;
        color: var(--item-color, #FF5C5C) !important;
        font-weight: 600;
        transform: none !important;
      }
      .ws-link--icon-only {
        justify-content: center;
        padding: 7px 4px;
        gap: 0;
      }
      .ws-link--icon-only:hover:not(.ws-link--active) {
        transform: scale(1.08);
      }
      .ws-link--recent .ws-link__label {
        flex: 1; min-width: 0; overflow: hidden;
        text-overflow: ellipsis; white-space: nowrap;
      }

      /* ── Active indicator bar ── */
      .ws-active-bar {
        position: absolute;
        left: 0; top: 50%;
        width: 3px; height: 65%;
        border-radius: 0 2px 2px 0;
        background: var(--item-color, #FF5C5C);
        transform: translateY(-50%) scaleY(0);
        transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
        flex-shrink: 0;
      }
      .ws-link--active .ws-active-bar {
        transform: translateY(-50%) scaleY(1);
      }

      /* ── Emoji container ── */
      .ws-link__emoji-wrap {
        font-size: 1rem; line-height: 1; flex-shrink: 0;
        width: 22px; height: 22px;
        display: flex; align-items: center; justify-content: center;
        border-radius: 6px;
        transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), background 0.2s ease;
      }
      .ws-link--active .ws-link__emoji-wrap {
        background: color-mix(in srgb, var(--item-color, #FF5C5C) 15%, transparent);
        transform: scale(1.08);
      }
      .ws-link:hover:not(.ws-link--active) .ws-link__emoji-wrap {
        transform: scale(1.12);
      }

      .ws-link__label {
        flex: 1; min-width: 0; overflow: hidden;
        text-overflow: ellipsis; white-space: nowrap;
        letter-spacing: -0.005em;
      }
      .ws-link__badge {
        font-size: 0.5rem; font-weight: 700;
        padding: 1px 5px; border-radius: 999px;
        color: #fff; text-transform: uppercase;
        letter-spacing: 0.05em; flex-shrink: 0;
      }
      .ws-link__time {
        font-size: 0.625rem; color: var(--color-text-muted);
        font-weight: 500; flex-shrink: 0; white-space: nowrap;
      }

      /* ══ STAR BUTTON ══ */
      .ws-star-btn {
        background: none; border: none; padding: 2px 3px;
        border-radius: 5px; cursor: pointer;
        color: var(--color-text-muted); opacity: 0;
        transition: opacity 0.15s, color 0.15s, transform 0.2s;
        flex-shrink: 0; display: flex; align-items: center; justify-content: center;
      }
      .ws-star-btn--visible { opacity: 1; }
      .ws-star-btn--active { opacity: 1 !important; color: #f59e0b; }
      .ws-star-btn:hover { color: #f59e0b; transform: scale(1.2); }

      /* ══ DIVIDERS ══ */
      .ws-collapsed-divider {
        height: 1px; background: var(--color-border); margin: 5px 6px;
        transition: background 0.3s;
      }
      .ws-bottom-divider {
        height: 1px; background: var(--color-border); margin: 10px 4px 6px;
      }

      /* ══ EMPTY SEARCH ══ */
      .ws-empty-search {
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 8px; padding: 32px 16px;
        color: var(--color-text-muted); font-size: 0.8125rem;
        font-weight: 500; text-align: center;
      }

      /* ══ PROFILE FOOTER ══ */
      .ws-profile { padding: 8px; flex-shrink: 0; border-top: 1px solid var(--sidebar-border); }
      .ws-profile--collapsed { padding: 8px 4px; }
      .ws-profile__card {
        display: flex; align-items: center; gap: 9px;
        padding: 8px 10px; border-radius: 12px;
        background: var(--color-bg);
        border: 1px solid var(--color-border);
        transition: border-color 0.2s, box-shadow 0.2s;
      }
      .ws-profile__card:hover {
        border-color: var(--color-border-strong);
        box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      }

      /* ── Avatar Ring ── */
      .ws-avatar-ring {
        width: 32px; height: 32px; border-radius: 50%; padding: 2px;
        flex-shrink: 0; position: relative;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1);
        cursor: pointer;
      }
      .ws-avatar-ring:hover { transform: scale(1.1); }
      .ws-avatar-ring--sm { width: 28px; height: 28px; padding: 2px; }
      .ws-avatar-ring__inner {
        width: 100%; height: 100%; border-radius: 50%;
        background: var(--color-surface);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .ws-status-dot {
        position: absolute; bottom: 0; right: 0;
        width: 9px; height: 9px; border-radius: 50%;
        background: #10b981; border: 2px solid var(--color-surface);
        box-shadow: 0 0 4px rgba(16,185,129,0.6);
      }
      .ws-status-dot::before {
        content: ''; position: absolute; inset: -2px; border-radius: 50%;
        background: rgba(16,185,129,0.3);
        animation: ws-status-pulse 2.5s ease-in-out infinite;
      }
      @keyframes ws-status-pulse {
        0%, 100% { transform: scale(1); opacity: 0.8; }
        50%       { transform: scale(1.8); opacity: 0; }
      }

      .ws-profile__info { flex: 1; min-width: 0; }
      .ws-profile__name {
        font-size: 0.8125rem; font-weight: 600;
        color: var(--color-text-primary); letter-spacing: -0.01em;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .ws-profile__email {
        font-size: 0.6875rem; color: var(--color-text-muted);
        font-weight: 500; white-space: nowrap; overflow: hidden;
        text-overflow: ellipsis; margin-top: 1px;
      }
      .ws-signout-btn {
        background: none; border: none; padding: 5px; border-radius: 7px;
        cursor: pointer; color: var(--color-text-muted);
        display: flex; align-items: center;
        transition: color 0.15s, background 0.15s, transform 0.15s;
        flex-shrink: 0;
      }
      .ws-signout-btn:hover { color: #EF4444; background: rgba(239,68,68,0.08); transform: scale(1.1); }

      /* ══ BOOKMARKS ══ */
      .ws-bookmark-count {
        display: inline-flex; align-items: center; justify-content: center;
        font-size: 0.5rem; font-weight: 700;
        padding: 1px 5px; border-radius: 999px;
        background: rgba(245,158,11,0.15); color: #f59e0b;
        margin-left: 4px;
      }
      .ws-bookmark-item {
        display: flex; align-items: center; gap: 8px;
        padding: 5px 8px; border-radius: 8px; margin-bottom: 1px;
        transition: background 0.12s;
      }
      .ws-bookmark-item:hover { background: rgba(245,158,11,0.06); }
      .ws-bookmark-label {
        flex: 1; font-size: 0.8125rem; font-weight: 500;
        color: var(--color-text-secondary);
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0;
      }
      .ws-bookmark-remove {
        background: none; border: none; cursor: pointer; padding: 3px;
        border-radius: 4px; color: var(--color-text-muted);
        display: flex; opacity: 0;
        transition: opacity 0.15s, color 0.15s, transform 0.15s;
      }
      .ws-bookmark-item:hover .ws-bookmark-remove { opacity: 1; }
      .ws-bookmark-remove:hover { color: #EF4444; transform: scale(1.2); }
      .ws-link--more { min-height: 26px; padding: 4px 8px; }

      /* ══ COLLAPSE BUTTON ══ */
      .ws-collapse-btn {
        position: absolute; right: -14px; top: 72px;
        width: 28px; height: 28px; border-radius: 50%;
        background: var(--color-surface);
        border: 1.5px solid var(--color-border-strong);
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; color: var(--color-text-muted); z-index: 40;
        transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1);
      }
      .ws-collapse-btn:hover {
        background: #FF5C5C; color: #fff;
        border-color: #FF5C5C;
        box-shadow: 0 4px 14px rgba(255,92,92,0.4);
        transform: scale(1.08);
      }

      /* ══ color-mix fallback for older browsers ══ */
      @supports not (background: color-mix(in srgb, red 10%, transparent)) {
        .ws-link--active { background: rgba(255,92,92,0.1) !important; color: #FF5C5C !important; }
        .ws-link--active .ws-link__emoji-wrap { background: rgba(255,92,92,0.15); }
      }
    </style>
  `,
})
export class SidebarComponent implements OnInit {
  readonly authService  = inject(AuthService);
  readonly wn           = inject(WorkspaceNavService);
  readonly bookmarkSvc  = inject(BookmarkService);

  readonly isCollapsed = input<boolean>(false);
  readonly toggleCollapse = output<void>();

  readonly hoveredRoute = signal<string | null>(null);

  readonly coreSectionItems = ALL_SECTIONS.find(s => s.id === 'core')?.items ?? [];
  readonly nonCoreSections: NavSection[] = ALL_SECTIONS.filter(s => s.id !== 'core');

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  ngOnInit(): void { /* section defaults loaded from service storage */ }

  userName():    string { return this.authService.currentUser()?.name ?? 'User'; }
  userEmail():   string { return this.authService.currentUser()?.email ?? ''; }
  userInitial(): string { return (this.authService.currentUser()?.name ?? 'U')[0].toUpperCase(); }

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

  readonly resolvedAvatarUrl = computed(() =>
    this.authService.resolveAvatarUrl(this.authService.currentUser()?.avatar)
  );
  readonly builtinEmoji = computed(() =>
    this.authService.getBuiltinAvatarEmoji(this.authService.currentUser()?.avatar)
  );
  readonly avatarRing = computed(() => {
    const ring = this.authService.getBuiltinAvatarRing(this.authService.currentUser()?.avatar);
    return ring ?? this.avatarGradient();
  });

  @HostListener('document:keydown', ['$event'])
  onGlobalKey(e: KeyboardEvent): void {
    if (e.key === '/' && !this.isCollapsed()) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      e.preventDefault();
      this.searchInputRef?.nativeElement.focus();
    }
    if (e.key === 'Escape') {
      this.wn.searchQuery.set('');
    }
  }
}
