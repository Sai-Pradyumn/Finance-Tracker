import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { SplitService, SplitPerson as Person, SplitEntry } from './split.service';
import { TransferService } from '../transfers/services/transfer.service';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';

const PERSON_COLORS = [
  '#FF5C5C', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
];

@Component({
  selector: 'app-split',
  standalone: true,
  imports: [FormsModule, DatePipe, CurrencyFormatPipe, TooltipDirective],
  styles: [`
    /* ── Banner ──────────────────────────────────────────────── */
    .sp-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; }
    .sp-banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
      background: linear-gradient(135deg, #BE185D 0%, #EC4899 50%, #F472B6 100%);
    }
    .sp-banner-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px);
      background-size: 22px 22px;
      pointer-events: none;
    }
    .sp-banner-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.13);
      animation: spFloat 11s ease-in-out infinite;
    }
    .sp-ring-1 { width: 300px; height: 300px; top: -80px; right: -80px; animation-duration: 12s; }
    .sp-ring-2 { width: 190px; height: 190px; top: -25px; right: -15px; animation-duration: 9s; animation-delay: -4s; }
    .sp-ring-3 { width: 130px; height: 130px; bottom: -50px; left: -40px; border-color: rgba(255,255,255,0.08); animation-duration: 14s; animation-delay: -6s; }
    @keyframes spFloat {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33% { transform: translate(4px,-7px) rotate(5deg); }
      66% { transform: translate(-4px,4px) rotate(-4deg); }
    }
    .sp-banner-content {
      position: relative;
      z-index: 10;
      padding: 1.75rem 2rem;
    }
    .sp-banner-kpis {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }
    .sp-banner-kpi { }
    .sp-banner-kpi-label {
      font-size: 0.6rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.65);
      margin-bottom: 0.25rem;
      display: block;
    }
    .sp-banner-kpi-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.75rem;
      font-weight: 800;
      color: #fff;
      letter-spacing: -0.03em;
      line-height: 1;
    }
    .sp-banner-kpi-sub {
      font-size: 0.72rem;
      color: rgba(255,255,255,0.65);
      margin-top: 3px;
    }

    /* ── Section Cards ────────────────────────────────────────── */
    .sp-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.375rem 1.5rem;
    }
    .sp-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }
    .sp-card-title {
      font-family: 'Syne', sans-serif;
      font-weight: 700;
      font-size: 0.9375rem;
      color: var(--color-text-primary);
    }
    .sp-section-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #EC4899;
      box-shadow: 0 0 6px rgba(236,72,153,0.5);
      flex-shrink: 0;
    }
    .sp-ghost-btn {
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .sp-ghost-btn:hover { background: var(--color-bg-secondary); border-color: rgba(236,72,153,0.35); color: #EC4899; }

    /* ── Person Chips ─────────────────────────────────────────── */
    .sp-person-chip {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.375rem 0.75rem 0.375rem 0.375rem;
      border-radius: 99px;
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      transition: all 0.18s ease;
    }
    .sp-person-chip:hover { border-color: rgba(236,72,153,0.25); }
    .sp-person-avatar {
      width: 1.75rem;
      height: 1.75rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.7rem;
      font-weight: 800;
      color: #fff;
      flex-shrink: 0;
    }
    .sp-person-name { font-size: 0.8125rem; font-weight: 600; color: var(--color-text-primary); }
    .sp-person-balance { font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; font-weight: 700; }
    .sp-person-remove {
      background: none;
      border: none;
      cursor: pointer;
      color: var(--color-text-muted);
      padding: 0 2px;
      font-size: 1rem;
      line-height: 1;
      transition: color 0.15s;
    }
    .sp-person-remove:hover { color: #EF4444; }

    /* ── Person selector (in form) ───────────────────────────── */
    .sp-person-sel-btn {
      padding: 0.375rem 0.875rem;
      border-radius: 99px;
      font-size: 0.8rem;
      font-weight: 600;
      border: 2px solid var(--color-border);
      background: transparent;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }

    /* ── Add person input ─────────────────────────────────────── */
    .sp-input {
      width: 100%;
      padding: 0.575rem 0.875rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      font-size: 0.875rem;
      color: var(--color-text-primary);
      outline: none;
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .sp-input:focus { border-color: rgba(236,72,153,0.4); box-shadow: 0 0 0 3px rgba(236,72,153,0.08); }
    .sp-input-num { font-family: 'JetBrains Mono', monospace; text-align: center; }
    .sp-add-btn {
      padding: 0.575rem 1.125rem;
      border-radius: 0.75rem;
      border: none;
      background: linear-gradient(135deg, #EC4899, #BE185D);
      color: #fff;
      font-size: 0.8125rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.18s ease;
      white-space: nowrap;
    }
    .sp-add-btn:hover { box-shadow: 0 4px 14px rgba(236,72,153,0.4); transform: translateY(-1px); }
    .sp-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); margin-bottom: 0.375rem; display: block; }

    /* ── Entry form card ─────────────────────────────────────── */
    .sp-entry-card {
      border-color: rgba(236,72,153,0.3);
      background: rgba(236,72,153,0.02);
    }
    .sp-save-btn {
      padding: 0.575rem 1.25rem;
      border-radius: 0.75rem;
      border: none;
      background: linear-gradient(135deg, #EC4899, #BE185D);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 3px 12px rgba(236,72,153,0.35);
      transition: all 0.2s ease;
    }
    .sp-save-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(236,72,153,0.45); }

    /* ── Settlement cards ────────────────────────────────────── */
    .sp-settle-card {
      background: rgba(236,72,153,0.04);
      border-color: rgba(236,72,153,0.2);
    }
    .sp-settle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.75rem 1rem;
      background: var(--color-surface);
      border-radius: 0.75rem;
      border: 1px solid var(--color-border);
      transition: all 0.18s ease;
    }
    .sp-settle-row:hover { border-color: rgba(236,72,153,0.25); }
    .sp-settle-avatar {
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.8rem;
      font-weight: 800;
      color: #fff;
    }

    /* ── Entry rows ──────────────────────────────────────────── */
    .sp-entry-row {
      padding: 1rem 1.125rem;
      border-radius: 0.875rem;
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      transition: all 0.18s ease;
    }
    .sp-entry-row:hover { border-color: rgba(236,72,153,0.2); box-shadow: 0 2px 10px rgba(0,0,0,0.06); }
    .sp-entry-row.settled-row { opacity: 0.62; }
    .sp-settle-action-btn {
      padding: 0.25rem 0.625rem;
      border-radius: 0.5rem;
      border: 1px solid rgba(34,197,94,0.3);
      background: rgba(34,197,94,0.08);
      color: #22c55e;
      font-size: 0.72rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .sp-settle-action-btn:hover { background: rgba(34,197,94,0.18); }
    .sp-delete-action-btn {
      padding: 0.25rem 0.5rem;
      border-radius: 0.5rem;
      border: 1px solid var(--color-border);
      background: transparent;
      color: var(--color-text-muted);
      font-size: 0.72rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .sp-delete-action-btn:hover { border-color: rgba(239,68,68,0.35); color: #EF4444; background: rgba(239,68,68,0.06); }

    /* ── Filter pills ─────────────────────────────────────────── */
    .sp-filter-pill {
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      font-size: 0.75rem;
      font-weight: 600;
      border: 1px solid var(--color-border);
      background: transparent;
      color: var(--color-text-muted);
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .sp-filter-pill.active { background: #EC4899; color: #fff; border-color: #EC4899; }

    /* ── Header CTA ──────────────────────────────────────────── */
    .sp-cta-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1.25rem;
      border-radius: 2rem;
      background: linear-gradient(135deg, #EC4899 0%, #BE185D 100%);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(236,72,153,0.38);
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sp-cta-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(236,72,153,0.48); }

    /* ── Net balance dot ─────────────────────────────────────── */
    .sp-net-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .sp-split-share-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 99px;
      font-size: 0.7rem;
      font-weight: 600;
      background: var(--color-bg-secondary);
      border: 1px solid var(--color-border);
      color: var(--color-text-secondary);
    }
    .sp-share-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #EC4899;">Social Finance</span>
          <h1 class="ft-page-title">Split &amp; Settle</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">Track shared expenses and settle debts fairly</p>
        </div>
        <button class="sp-cta-btn" (click)="showAddEntry = !showAddEntry">
          <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Expense
        </button>
      </div>

      <!-- Pink gradient banner -->
      <div class="sp-banner-wrap">
        <div class="sp-banner-bg">
          <div class="sp-banner-texture"></div>
          <div class="sp-banner-ring sp-ring-1"></div>
          <div class="sp-banner-ring sp-ring-2"></div>
          <div class="sp-banner-ring sp-ring-3"></div>
        </div>
        <div class="sp-banner-content">
          <div class="sp-banner-kpis">
            <div class="sp-banner-kpi">
              <span class="sp-banner-kpi-label">You Are Owed</span>
              <div class="sp-banner-kpi-val" style="color: #86efac;">{{ totalOwedToYou() | currencyFormat }}</div>
              <div class="sp-banner-kpi-sub">from {{ owedToYouCount() }} {{ owedToYouCount() === 1 ? 'person' : 'people' }}</div>
            </div>
            <div class="sp-banner-kpi">
              <span class="sp-banner-kpi-label">You Owe</span>
              <div class="sp-banner-kpi-val" style="color: #fca5a5;">{{ totalYouOwe() | currencyFormat }}</div>
              <div class="sp-banner-kpi-sub">to {{ youOweCount() }} {{ youOweCount() === 1 ? 'person' : 'people' }}</div>
            </div>
            <div class="sp-banner-kpi">
              <span class="sp-banner-kpi-label">Net Balance</span>
              <div class="sp-banner-kpi-val">{{ netBalance() >= 0 ? '+' : '' }}{{ netBalance() | currencyFormat }}</div>
              <div class="sp-banner-kpi-sub">{{ netBalance() >= 0 ? 'You are ahead' : 'You owe more' }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- People card -->
      <div class="sp-card">
        <div class="sp-card-header">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span class="sp-section-dot"></span>
            <span class="sp-card-title">People ({{ people().length }})</span>
          </div>
          <button class="sp-ghost-btn" (click)="showAddPerson = !showAddPerson">
            {{ showAddPerson ? 'Cancel' : '+ Add Person' }}
          </button>
        </div>

        @if (showAddPerson) {
          <div class="flex gap-2 mb-4">
            <input class="sp-input flex-1" placeholder="Person's name" [(ngModel)]="newPersonName" (keydown.enter)="addPerson()" />
            <button class="sp-add-btn" (click)="addPerson()">Add</button>
          </div>
        }

        @if (people().length === 0) {
          <div style="text-align: center; padding: 2rem; color: var(--color-text-muted);">
            <p style="font-size: 2rem; margin-bottom: 0.5rem;">👥</p>
            <p style="font-size: 0.875rem;">Add people to start splitting expenses</p>
          </div>
        } @else {
          <div style="display: flex; flex-wrap: wrap; gap: 0.625rem;">
            @for (person of people(); track person.id) {
              <div class="sp-person-chip">
                <div class="sp-person-avatar" [style.background]="person.color">
                  {{ person.name.charAt(0).toUpperCase() }}
                </div>
                <span class="sp-person-name">{{ person.name }}</span>
                <span class="sp-person-balance" [style.color]="personBalance(person.id) >= 0 ? '#22c55e' : '#FF5C5C'">
                  {{ personBalance(person.id) >= 0 ? '+' : '' }}{{ personBalance(person.id) | currencyFormat }}
                </span>
                <button class="sp-person-remove" (click)="removePerson(person.id)">&times;</button>
              </div>
            }
          </div>
        }
      </div>

      <!-- Add Entry Form -->
      @if (showAddEntry) {
        <div class="sp-card sp-entry-card">
          <div class="sp-card-header">
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="sp-section-dot"></span>
              <span class="sp-card-title">New Shared Expense</span>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div style="grid-column: 1 / -1;">
              <label class="sp-label">Description</label>
              <input class="sp-input" placeholder="e.g. Dinner at restaurant" [(ngModel)]="newEntry.description" />
            </div>

            <div>
              <label class="sp-label">Total Amount (₹)</label>
              <input class="sp-input sp-input-num" type="number" placeholder="0" [(ngModel)]="newEntry.amount" min="0" />
            </div>

            <div>
              <label class="sp-label">Date</label>
              <input class="sp-input" type="date" [(ngModel)]="newEntry.date" />
            </div>

            <div style="grid-column: 1 / -1;">
              <label class="sp-label">Paid By</label>
              @if (people().length === 0) {
                <p style="font-size: 0.8rem; color: var(--color-text-muted); padding: 0.5rem 0;">Add people first to select who paid.</p>
              } @else {
                <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.25rem;">
                  @for (person of people(); track person.id) {
                    <button class="sp-person-sel-btn"
                      [style.border-color]="newEntry.paidBy === person.id ? person.color : 'var(--color-border)'"
                      [style.background]="newEntry.paidBy === person.id ? person.color + '22' : 'transparent'"
                      [style.color]="newEntry.paidBy === person.id ? person.color : 'var(--color-text-secondary)'"
                      (click)="newEntry.paidBy = person.id">
                      {{ person.name }}
                    </button>
                  }
                </div>
              }
            </div>

            <div style="grid-column: 1 / -1;">
              <label class="sp-label">Split With (select all who shared)</label>
              @if (people().length === 0) {
                <p style="font-size: 0.8rem; color: var(--color-text-muted); padding: 0.5rem 0;">Add people first.</p>
              } @else {
                <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.25rem;">
                  @for (person of people(); track person.id) {
                    <button class="sp-person-sel-btn"
                      [style.border-color]="newEntry.splitWith.includes(person.id) ? person.color : 'var(--color-border)'"
                      [style.background]="newEntry.splitWith.includes(person.id) ? person.color + '22' : 'transparent'"
                      [style.color]="newEntry.splitWith.includes(person.id) ? person.color : 'var(--color-text-secondary)'"
                      (click)="toggleSplitWith(person.id)">
                      {{ person.name }}
                    </button>
                  }
                </div>
                @if (newEntry.splitWith.length > 0 && newEntry.amount > 0) {
                  <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.5rem;">
                    Each person pays: <span style="font-family: 'JetBrains Mono', monospace; color: #EC4899; font-weight: 700;">{{ (newEntry.amount / newEntry.splitWith.length) | currencyFormat }}</span>
                  </p>
                }
              }
            </div>
          </div>

          <div style="display: flex; gap: 0.75rem; margin-top: 1.25rem;">
            <button class="sp-save-btn" (click)="addEntry()">Save Expense</button>
            <button class="sp-ghost-btn" (click)="cancelAddEntry()">Cancel</button>
          </div>
        </div>
      }

      <!-- Settlement Suggestions -->
      @if (settlements().length > 0) {
        <div class="sp-card sp-settle-card">
          <div class="sp-card-header">
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="sp-section-dot"></span>
              <span class="sp-card-title">💡 Settlement Suggestions</span>
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            @for (s of settlements(); track s.from + s.to) {
              <div class="sp-settle-row">
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                  <div class="sp-settle-avatar" [style.background]="getPersonColor(s.from)">
                    {{ getPersonName(s.from).charAt(0) }}
                  </div>
                  <div>
                    <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">
                      {{ getPersonName(s.from) }} → {{ getPersonName(s.to) }}
                    </p>
                    <p style="font-size: 0.72rem; color: var(--color-text-muted);">to clear all debts</p>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 700; color: #EC4899;">
                    {{ s.amount | currencyFormat }}
                  </span>
                  <button class="sp-settle-action-btn" [disabled]="recordingSettlement() !== null" (click)="recordSettlement(s)" ftTip="Log this payment as a transfer">
                    @if (recordingSettlement() === s.from + s.to) { Logging… } @else { Record }
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Entries List -->
      <div class="sp-card">
        <div class="sp-card-header">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span class="sp-section-dot"></span>
            <span class="sp-card-title">Expenses ({{ filteredEntries().length }})</span>
          </div>
          <div style="display: flex; gap: 0.375rem;">
            @for (f of filterOptions; track f.value) {
              <button class="sp-filter-pill" [class.active]="activeFilter() === f.value" (click)="activeFilter.set(f.value)">
                {{ f.label }}
              </button>
            }
          </div>
        </div>

        @if (filteredEntries().length === 0) {
          <div style="text-align: center; padding: 2.5rem; color: var(--color-text-muted);">
            <p style="font-size: 2rem; margin-bottom: 0.5rem;">💸</p>
            <p style="font-size: 0.875rem;">No {{ activeFilter() === 'all' ? '' : activeFilter() + ' ' }}expenses yet</p>
          </div>
        } @else {
          <div style="display: flex; flex-direction: column; gap: 0.625rem;">
            @for (entry of filteredEntries(); track entry.id) {
              <div class="sp-entry-row" [class.settled-row]="entry.settled">
                <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem;">
                  <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                      <p style="font-size: 0.9375rem; font-weight: 600; color: var(--color-text-primary);">{{ entry.description }}</p>
                      @if (entry.settled) {
                        <span style="font-size: 0.6rem; font-weight: 700; padding: 0.175rem 0.5rem; border-radius: 99px; background: rgba(34,197,94,0.12); color: #22c55e; border: 1px solid rgba(34,197,94,0.25);">Settled</span>
                      }
                    </div>
                    <div style="display: flex; align-items: center; gap: 0.75rem; margin-top: 0.25rem; flex-wrap: wrap;">
                      <span style="font-size: 0.72rem; color: var(--color-text-muted);">{{ entry.date | date:'dd MMM yyyy' }}</span>
                      <span style="font-size: 0.72rem; color: var(--color-text-muted);">
                        Paid by <strong style="color: var(--color-text-secondary);">{{ getPersonName(entry.paidBy) }}</strong>
                      </span>
                      <span style="font-size: 0.72rem; color: var(--color-text-muted);">Split {{ entry.splitWith.length }} ways</span>
                    </div>
                    <div style="display: flex; flex-wrap: wrap; gap: 0.375rem; margin-top: 0.5rem;">
                      @for (pid of entry.splitWith; track pid) {
                        <span class="sp-split-share-tag">
                          <span class="sp-share-dot" [style.background]="getPersonColor(pid)"></span>
                          {{ getPersonName(pid) }}: {{ (entry.amount / entry.splitWith.length) | currencyFormat }}
                        </span>
                      }
                    </div>
                  </div>

                  <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.5rem; flex-shrink: 0;">
                    <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.125rem; font-weight: 700; color: var(--color-text-primary);">
                      {{ entry.amount | currencyFormat }}
                    </p>
                    <div style="display: flex; gap: 0.375rem;">
                      @if (!entry.settled) {
                        <button class="sp-settle-action-btn" (click)="markSettled(entry.id)">✓ Settle</button>
                      }
                      <button class="sp-delete-action-btn" (click)="deleteEntry(entry.id)">Delete</button>
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class SplitComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly splitService = inject(SplitService);
  private readonly transferService = inject(TransferService);

  people = signal<Person[]>([]);
  entries = signal<SplitEntry[]>([]);
  recordingSettlement = signal<string | null>(null);

  showAddPerson = false;
  showAddEntry = false;
  newPersonName = '';
  activeFilter = signal<'all' | 'active' | 'settled'>('all');

  filterOptions = [
    { value: 'all' as const, label: 'All' },
    { value: 'active' as const, label: 'Active' },
    { value: 'settled' as const, label: 'Settled' },
  ];

  newEntry: { description: string; amount: number; paidBy: string; splitWith: string[]; date: string } = {
    description: '',
    amount: 0,
    paidBy: '',
    splitWith: [],
    date: new Date().toISOString().slice(0, 10),
  };

  filteredEntries = computed(() => {
    const f = this.activeFilter();
    const all = [...this.entries()].sort((a, b) => b.date.localeCompare(a.date));
    if (f === 'active') return all.filter(e => !e.settled);
    if (f === 'settled') return all.filter(e => e.settled);
    return all;
  });

  private balances = computed(() => {
    const map: Record<string, number> = {};
    for (const p of this.people()) map[p.id] = 0;

    for (const entry of this.entries()) {
      if (entry.settled) continue;
      const share = entry.amount / entry.splitWith.length;
      const payer = entry.paidBy;
      for (const pid of entry.splitWith) {
        if (pid === payer) continue;
        if (payer in map) map[payer] += share;
        if (pid in map) map[pid] -= share;
      }
    }
    return map;
  });

  personBalance(personId: string): number {
    return this.balances()[personId] ?? 0;
  }

  totalOwedToYou = computed(() =>
    Object.values(this.balances()).filter(v => v > 0).reduce((a, b) => a + b, 0)
  );

  totalYouOwe = computed(() =>
    Math.abs(Object.values(this.balances()).filter(v => v < 0).reduce((a, b) => a + b, 0))
  );

  netBalance = computed(() => this.totalOwedToYou() - this.totalYouOwe());

  owedToYouCount = computed(() => Object.values(this.balances()).filter(v => v > 0).length);
  youOweCount = computed(() => Object.values(this.balances()).filter(v => v < 0).length);

  settlements = computed(() => {
    const bal = { ...this.balances() };
    const suggestions: { from: string; to: string; amount: number }[] = [];
    const creditors = Object.entries(bal).filter(([, v]) => v > 0.01).sort((a, b) => b[1] - a[1]);
    const debtors = Object.entries(bal).filter(([, v]) => v < -0.01).sort((a, b) => a[1] - b[1]);
    let ci = 0, di = 0;
    const cred = creditors.map(([id, v]) => ({ id, amount: v }));
    const debt = debtors.map(([id, v]) => ({ id, amount: Math.abs(v) }));
    while (ci < cred.length && di < debt.length) {
      const pay = Math.min(cred[ci].amount, debt[di].amount);
      if (pay > 0.01) suggestions.push({ from: debt[di].id, to: cred[ci].id, amount: Math.round(pay) });
      cred[ci].amount -= pay;
      debt[di].amount -= pay;
      if (cred[ci].amount < 0.01) ci++;
      if (debt[di].amount < 0.01) di++;
    }
    return suggestions;
  });

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.splitService.getState().subscribe({
      next: data => {
        this.people.set(data.people ?? []);
        this.entries.set(data.entries ?? []);
      },
      error: () => this.toast.error('Failed to load your splits'),
    });
  }

  private save(): void {
    this.splitService.saveState({ people: this.people(), entries: this.entries() })
      .subscribe({ error: () => this.toast.error('Could not save. Please try again.') });
  }

  /** Record a settlement suggestion (A → B) as a person-to-person Transfer. */
  recordSettlement(s: { from: string; to: string; amount: number }): void {
    const key = s.from + s.to;
    if (this.recordingSettlement()) return;
    this.recordingSettlement.set(key);
    const fromName = this.getPersonName(s.from);
    const toName = this.getPersonName(s.to);
    this.transferService.createTransfer({
      amount: s.amount,
      fromAccount: fromName,
      toAccount: toName,
      transferType: 'to_person',
      transactionDate: new Date().toISOString(),
      notes: `Split settle-up: ${fromName} → ${toName}`,
    }).subscribe({
      next: () => {
        this.recordingSettlement.set(null);
        this.toast.success(`Logged ${fromName} → ${toName} as a transfer`);
      },
      error: () => { this.recordingSettlement.set(null); this.toast.error('Could not log the transfer'); },
    });
  }

  addPerson(): void {
    const name = this.newPersonName.trim();
    if (!name) { this.toast.error('Enter a name'); return; }
    if (this.people().some(p => p.name.toLowerCase() === name.toLowerCase())) {
      this.toast.error('Person already exists'); return;
    }
    const color = PERSON_COLORS[this.people().length % PERSON_COLORS.length];
    this.people.update(ps => [...ps, { id: crypto.randomUUID(), name, color }]);
    this.newPersonName = '';
    this.showAddPerson = false;
    this.save();
    this.toast.success(`${name} added`);
  }

  removePerson(id: string): void {
    const inUse = this.entries().some(e => e.paidBy === id || e.splitWith.includes(id));
    if (inUse) { this.toast.error('Cannot remove — person is used in existing entries'); return; }
    this.people.update(ps => ps.filter(p => p.id !== id));
    this.save();
    this.toast.success('Person removed');
  }

  toggleSplitWith(id: string): void {
    if (this.newEntry.splitWith.includes(id)) {
      this.newEntry.splitWith = this.newEntry.splitWith.filter(x => x !== id);
    } else {
      this.newEntry.splitWith = [...this.newEntry.splitWith, id];
    }
  }

  addEntry(): void {
    if (!this.newEntry.description.trim()) { this.toast.error('Enter a description'); return; }
    if (!this.newEntry.amount || this.newEntry.amount <= 0) { this.toast.error('Enter a valid amount'); return; }
    if (!this.newEntry.paidBy) { this.toast.error('Select who paid'); return; }
    if (this.newEntry.splitWith.length < 2) { this.toast.error('Select at least 2 people to split with'); return; }

    const entry: SplitEntry = {
      id: crypto.randomUUID(),
      description: this.newEntry.description.trim(),
      amount: this.newEntry.amount,
      paidBy: this.newEntry.paidBy,
      splitWith: [...this.newEntry.splitWith],
      date: this.newEntry.date,
      settled: false,
    };
    this.entries.update(es => [entry, ...es]);
    this.save();
    this.cancelAddEntry();
    this.toast.success('Expense added');
  }

  cancelAddEntry(): void {
    this.showAddEntry = false;
    this.newEntry = {
      description: '',
      amount: 0,
      paidBy: '',
      splitWith: [],
      date: new Date().toISOString().slice(0, 10),
    };
  }

  markSettled(id: string): void {
    this.entries.update(es => es.map(e => e.id === id ? { ...e, settled: true } : e));
    this.save();
    this.toast.success('Marked as settled');
  }

  deleteEntry(id: string): void {
    this.entries.update(es => es.filter(e => e.id !== id));
    this.save();
    this.toast.success('Entry deleted');
  }

  getPersonName(id: string): string {
    return this.people().find(p => p.id === id)?.name ?? 'Unknown';
  }

  getPersonColor(id: string): string {
    return this.people().find(p => p.id === id)?.color ?? '#888';
  }
}
