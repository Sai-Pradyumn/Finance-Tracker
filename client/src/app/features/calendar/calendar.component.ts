import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CalendarService, DayFinancialData } from './calendar.service';
import { ToastService } from '../../core/services/toast.service';
import { NotesService, Note } from '../notes/notes.service';
import { AttachmentService, Attachment } from '../attachments/attachment.service';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

interface CalendarDay {
  date: Date;
  dateStr: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  data: DayFinancialData | null;
}

interface CalendarReminder {
  id: string;
  date: string;
  text: string;
  ts: number;
}

const WEEKDAYS    = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const REMINDERS_KEY    = 'ft_calendar_reminders';
const CAL_ATT_LINK_KEY = 'ft_cal_attachment_links';

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [DatePipe, DecimalPipe, TitleCasePipe, RouterLink, FormsModule, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Financial Calendar</span>
          <h1 class="ft-page-title">{{ MONTH_NAMES[currentMonth() - 1] }} {{ currentYear() }}</h1>
        </div>
        <div class="flex items-center gap-2">
          <button (click)="prevMonth()"
            class="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
            style="background:var(--color-surface);border:1px solid var(--color-border);color:var(--color-text-secondary);"
            onmouseenter="this.style.background='var(--color-bg-secondary)'"
            onmouseleave="this.style.background='var(--color-surface)'">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button (click)="goToday()"
            class="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
            style="background:var(--color-surface);border:1px solid var(--color-border);color:var(--color-text-secondary);"
            onmouseenter="this.style.borderColor='#FF5C5C';this.style.color='#FF5C5C'"
            onmouseleave="this.style.borderColor='';this.style.color=''">
            Today
          </button>
          <button (click)="nextMonth()"
            class="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
            style="background:var(--color-surface);border:1px solid var(--color-border);color:var(--color-text-secondary);"
            onmouseenter="this.style.background='var(--color-bg-secondary)'"
            onmouseleave="this.style.background='var(--color-surface)'">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
      </div>

      <!-- Legend -->
      <div class="flex items-center gap-4 text-xs flex-wrap" style="color:var(--color-text-muted);">
        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:#FF5C5C;"></span>Expense</span>
        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:#10B981;"></span>Income</span>
        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:#8B5CF6;"></span>Subscription</span>
        <span class="flex items-center gap-1.5"><span style="font-size:10px;">📝</span>Note</span>
        <span class="flex items-center gap-1.5"><span style="font-size:10px;">⏰</span>Reminder</span>
      </div>

      <!-- Month summary -->
      @if (!isLoading()) {
        <div class="grid grid-cols-3 gap-3">
          <div class="rounded-2xl p-4" style="background:rgba(255,92,92,0.06);border:1px solid rgba(255,92,92,0.12);">
            <p class="text-xs font-semibold mb-1" style="color:#FF5C5C;">Total Expenses</p>
            <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:1.1rem;color:var(--color-text-primary);">₹{{ monthSummary().expenses | number:'1.0-0' }}</p>
          </div>
          <div class="rounded-2xl p-4" style="background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.12);">
            <p class="text-xs font-semibold mb-1" style="color:#10B981;">Total Income</p>
            <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:1.1rem;color:var(--color-text-primary);">₹{{ monthSummary().income | number:'1.0-0' }}</p>
          </div>
          <div class="rounded-2xl p-4" style="background:rgba(139,92,246,0.06);border:1px solid rgba(139,92,246,0.12);">
            <p class="text-xs font-semibold mb-1" style="color:#8B5CF6;">Subscriptions</p>
            <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:1.1rem;color:var(--color-text-primary);">₹{{ monthSummary().subscriptions | number:'1.0-0' }}</p>
          </div>
        </div>
      }

      <!-- Calendar Grid -->
      <div class="rounded-2xl overflow-hidden" style="background:var(--color-surface);border:1px solid var(--color-border);">
        <div class="grid grid-cols-7">
          @for (day of WEEKDAYS; track day) {
            <div class="py-3 text-center text-xs font-semibold uppercase tracking-wider"
              style="color:var(--color-text-muted);border-bottom:1px solid var(--color-border);">
              {{ day }}
            </div>
          }
        </div>

        @if (isLoading()) {
          <div class="flex items-center justify-center py-16" style="color:var(--color-text-muted);">
            <span class="w-6 h-6 border-2 rounded-full mr-3" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:calSpin 0.8s linear infinite;"></span>
            Loading…
          </div>
        } @else {
          <div class="grid grid-cols-7">
            @for (day of calendarDays(); track day.dateStr) {
              <div
                class="min-h-[80px] sm:min-h-[100px] p-2 cursor-pointer transition-colors duration-150 relative"
                [style.background]="selectedDate() === day.dateStr ? 'rgba(255,92,92,0.07)' : 'transparent'"
                [style.opacity]="day.isCurrentMonth ? '1' : '0.38'"
                [style.border-bottom]="'1px solid var(--color-border)'"
                [style.border-right]="'1px solid var(--color-border)'"
                ftClickable [attr.aria-label]="'View ' + day.dateStr"
                (click)="selectDay(day)">

                <!-- Date number -->
                <div class="flex justify-end mb-1">
                  <span class="w-6 h-6 flex items-center justify-center rounded-full text-xs font-semibold"
                    [style.background]="day.isToday ? '#FF5C5C' : selectedDate() === day.dateStr ? 'rgba(255,92,92,0.15)' : 'transparent'"
                    [style.color]="day.isToday ? '#fff' : day.isCurrentMonth ? 'var(--color-text-primary)' : 'var(--color-text-muted)'">
                    {{ day.date.getDate() }}
                  </span>
                </div>

                @if (day.isCurrentMonth) {
                  <div class="space-y-0.5">
                    @if (day.data && day.data.expenses > 0) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold truncate" style="color:#FF5C5C;">
                        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background:#FF5C5C;"></span>
                        <span class="truncate">₹{{ day.data.expenses | number:'1.0-0' }}</span>
                      </div>
                    }
                    @if (day.data && day.data.income > 0) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold truncate" style="color:#10B981;">
                        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background:#10B981;"></span>
                        <span class="truncate">₹{{ day.data.income | number:'1.0-0' }}</span>
                      </div>
                    }
                    @if (day.data && day.data.subscriptions > 0) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold truncate" style="color:#8B5CF6;">
                        <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background:#8B5CF6;"></span>
                        <span class="truncate">Sub</span>
                      </div>
                    }
                    @if (notesByDate()[day.dateStr]?.length) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold" style="color:#D97706;">
                        <span style="font-size:8px;">📝</span>
                        <span>{{ notesByDate()[day.dateStr].length }}</span>
                      </div>
                    }
                    @if (remindersByDate()[day.dateStr]?.length) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold" style="color:#6366F1;">
                        <span style="font-size:8px;">⏰</span>
                      </div>
                    }
                    @if (calAttLinks()[day.dateStr]?.length) {
                      <div class="flex items-center gap-1 text-[10px] font-semibold" style="color:#0EA5E9;">
                        <span style="font-size:8px;">📎</span>
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>

    </div>

    <!-- ── Bottom-sheet backdrop ─────────────────────────────────────────── -->
    @if (selectedDate()) {
      <div class="cal-backdrop" (click)="closeSheet()"></div>

      <!-- ── Bottom sheet ──────────────────────────────────────────────── -->
      <div class="cal-sheet">

        <!-- Drag handle -->
        <div class="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div style="width:36px;height:4px;border-radius:2px;background:var(--color-border);"></div>
        </div>

        <!-- Sheet header -->
        <div class="flex items-center justify-between px-5 py-3 flex-shrink-0" style="border-bottom:1px solid var(--color-border);">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider mb-0.5" style="color:#FF5C5C;">
              {{ selectedDate() | date:'EEEE' }}
            </p>
            <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.05rem;color:var(--color-text-primary);">
              {{ selectedDate() | date:'MMMM d, y' }}
            </h3>
          </div>
          <div class="flex items-center gap-2">
            <!-- Quick add buttons -->
            <a [routerLink]="['/expenses/new']"
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style="background:#FF5C5C;"
              title="Add expense">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Expense
            </a>
            <a [routerLink]="['/income/new']"
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style="background:#10B981;"
              title="Add income">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Income
            </a>
            <button (click)="closeSheet()"
              class="w-8 h-8 rounded-xl flex items-center justify-center"
              style="background:var(--color-bg-secondary);color:var(--color-text-muted);">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Sheet scrollable body -->
        <div class="cal-sheet-body">

          <!-- KPI row -->
          <div class="grid grid-cols-3 gap-3 mb-5">
            <div class="rounded-xl p-3 text-center" style="background:rgba(255,92,92,0.06);border:1px solid rgba(255,92,92,0.1);">
              <p class="text-[10px] font-semibold mb-1" style="color:#FF5C5C;">EXPENSE</p>
              <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:0.9rem;color:var(--color-text-primary);">
                {{ selectedDayData()?.expenses ? '₹' + ((selectedDayData()!.expenses) | number:'1.0-0') : '—' }}
              </p>
            </div>
            <div class="rounded-xl p-3 text-center" style="background:rgba(16,185,129,0.06);border:1px solid rgba(16,185,129,0.1);">
              <p class="text-[10px] font-semibold mb-1" style="color:#10B981;">INCOME</p>
              <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:0.9rem;color:var(--color-text-primary);">
                {{ selectedDayData()?.income ? '₹' + ((selectedDayData()!.income) | number:'1.0-0') : '—' }}
              </p>
            </div>
            <div class="rounded-xl p-3 text-center" style="background:rgba(139,92,246,0.06);border:1px solid rgba(139,92,246,0.1);">
              <p class="text-[10px] font-semibold mb-1" style="color:#8B5CF6;">SUB DUE</p>
              <p style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:0.9rem;color:var(--color-text-primary);">
                {{ selectedDayData()?.subscriptions ? '₹' + ((selectedDayData()!.subscriptions) | number:'1.0-0') : '—' }}
              </p>
            </div>
          </div>

          <!-- Transactions -->
          @if (selectedDayItems().length > 0) {
            <div class="mb-5">
              <p class="cal-section-label">Transactions</p>
              <div class="space-y-1.5">
                @for (item of selectedDayItems(); track item._id) {
                  <a
                    [routerLink]="item.type === 'expense' ? ['/expenses', item._id, 'edit'] : item.type === 'income' ? ['/income', item._id, 'edit'] : ['/subscriptions']"
                    class="flex items-center justify-between rounded-xl px-3 py-2.5 transition-opacity"
                    [style.background]="item.type === 'expense' ? 'rgba(255,92,92,0.06)' : item.type === 'income' ? 'rgba(16,185,129,0.06)' : 'rgba(139,92,246,0.06)'"
                    [style.border]="item.type === 'expense' ? '1px solid rgba(255,92,92,0.15)' : item.type === 'income' ? '1px solid rgba(16,185,129,0.15)' : '1px solid rgba(139,92,246,0.15)'"
                    style="text-decoration:none;"
                    onmouseenter="this.style.opacity='0.8'" onmouseleave="this.style.opacity='1'">
                    <div class="flex items-center gap-2.5">
                      <span class="text-sm">{{ item.type === 'expense' ? '💸' : item.type === 'income' ? '💰' : '🔄' }}</span>
                      <span class="text-sm font-medium" style="color:var(--color-text-primary);">{{ item.title || (item.type | titlecase) }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="text-sm font-bold"
                        [style.color]="item.type === 'expense' ? '#FF5C5C' : item.type === 'income' ? '#10B981' : '#8B5CF6'">
                        ₹{{ item.amount | number:'1.0-0' }}
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);opacity:0.5;"><polyline points="9 18 15 12 9 6"/></svg>
                    </div>
                  </a>
                }
              </div>
            </div>
          }

          <!-- Linked Notes -->
          <div class="mb-5">
            <div class="flex items-center justify-between mb-2">
              <p class="cal-section-label mb-0">📝 Notes</p>
              <button type="button" (click)="showNotePicker.set(!showNotePicker())"
                class="text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
                style="background:rgba(99,102,241,0.1);color:#6366F1;border:none;cursor:pointer;">
                {{ showNotePicker() ? 'Close' : '+ Link Note' }}
              </button>
            </div>

            @if (showNotePicker()) {
              <div class="mb-3 rounded-xl p-3" style="background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                <input type="text" placeholder="Search notes…"
                  [(ngModel)]="notePickerSearch"
                  class="w-full bg-transparent outline-none text-sm mb-2"
                  style="color:var(--color-text-primary);border-bottom:1px solid var(--color-border);padding-bottom:6px;" />
                <div class="space-y-1 max-h-36 overflow-y-auto">
                  @for (note of filteredPickableNotes(); track note._id) {
                    <button type="button" (click)="linkNote(note)"
                      class="w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors"
                      style="background:var(--color-surface);border:1px solid var(--color-border);color:var(--color-text-secondary);cursor:pointer;"
                      onmouseenter="this.style.borderColor='#6366f1'" onmouseleave="this.style.borderColor=''">
                      {{ notePreview(note.content) }}
                    </button>
                  }
                  @if (filteredPickableNotes().length === 0) {
                    <p class="text-xs text-center py-3" style="color:var(--color-text-muted);">No unlocked notes found</p>
                  }
                </div>
              </div>
            }

            @if (selectedDateNotes().length === 0 && !showNotePicker()) {
              <p class="text-xs py-2" style="color:var(--color-text-muted);">No notes linked to this date. Click "+ Link Note" to attach one.</p>
            }

            <div class="space-y-2">
              @for (note of selectedDateNotes(); track note._id) {
                <div class="rounded-xl p-3 flex items-start gap-2" [style.background]="note.color">
                  <div class="flex-1 text-xs leading-relaxed" style="color:#1f2937;">{{ notePreview(note.content) }}</div>
                  <button type="button" (click)="unlinkNote(note)"
                    class="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
                    style="background:rgba(0,0,0,0.12);border:none;cursor:pointer;color:rgba(0,0,0,0.5);"
                    title="Unlink">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- Attachments -->
          <div class="mb-5">
            <div class="flex items-center justify-between mb-2">
              <p class="cal-section-label mb-0">📎 Attachments</p>
              <button type="button" (click)="toggleAttachmentPicker()"
                class="text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
                style="background:rgba(14,165,233,0.1);color:#0EA5E9;border:none;cursor:pointer;">
                {{ showAttachmentPicker() ? 'Close' : '+ Attach' }}
              </button>
            </div>

            @if (showAttachmentPicker()) {
              <div class="mb-3 rounded-xl p-3" style="background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                @if (isLoadingAttachments()) {
                  <p class="text-xs text-center py-3" style="color:var(--color-text-muted);">Loading attachments…</p>
                } @else {
                  <input type="text" placeholder="Search attachments…"
                    [(ngModel)]="attPickerSearch"
                    class="w-full bg-transparent outline-none text-sm mb-2"
                    style="color:var(--color-text-primary);border-bottom:1px solid var(--color-border);padding-bottom:6px;" />
                  <div class="space-y-1 max-h-40 overflow-y-auto">
                    @for (att of filteredPickableAttachments(); track att._id) {
                      <button type="button" (click)="linkAttachment(att)"
                        class="w-full text-left rounded-lg px-2.5 py-2 transition-colors"
                        style="background:var(--color-surface);border:1px solid var(--color-border);cursor:pointer;"
                        onmouseenter="this.style.borderColor='#0ea5e9'" onmouseleave="this.style.borderColor=''">
                        <div class="flex items-center gap-2">
                          <span class="text-sm">{{ attIcon(att.mimeType) }}</span>
                          <div class="flex-1 min-w-0">
                            <p class="text-xs font-medium truncate" style="color:var(--color-text-primary);">{{ att.originalName }}</p>
                            <p class="text-[10px]" style="color:var(--color-text-muted);">{{ attSvc.formatSize(att.size) }} · {{ att.entityType }}</p>
                          </div>
                        </div>
                      </button>
                    }
                    @if (filteredPickableAttachments().length === 0) {
                      <p class="text-xs text-center py-3" style="color:var(--color-text-muted);">No attachments found</p>
                    }
                  </div>
                }
              </div>
            }

            @if (selectedDateAttachments().length === 0 && !showAttachmentPicker()) {
              <p class="text-xs py-2" style="color:var(--color-text-muted);">No attachments linked. Click "+ Attach" to link one from your workspace.</p>
            }

            <div class="space-y-1.5">
              @for (att of selectedDateAttachments(); track att._id) {
                <div class="flex items-center gap-2.5 rounded-xl px-3 py-2" style="background:rgba(14,165,233,0.06);border:1px solid rgba(14,165,233,0.14);">
                  <span class="text-sm flex-shrink-0">{{ attIcon(att.mimeType) }}</span>
                  <div class="flex-1 min-w-0">
                    <p class="text-xs font-medium truncate" style="color:var(--color-text-primary);">{{ att.originalName }}</p>
                    <p class="text-[10px]" style="color:var(--color-text-muted);">{{ attSvc.formatSize(att.size) }}</p>
                  </div>
                  <button type="button" (click)="unlinkAttachment(att._id)"
                    class="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                    style="background:rgba(14,165,233,0.12);border:none;cursor:pointer;color:#0EA5E9;">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- Reminders -->
          <div class="mb-4">
            <div class="flex items-center justify-between mb-2">
              <p class="cal-section-label mb-0">⏰ Reminders</p>
              <button type="button" (click)="showReminderInput.set(!showReminderInput())"
                class="text-xs font-semibold px-2.5 py-1 rounded-lg"
                style="background:rgba(99,102,241,0.1);color:#6366F1;border:none;cursor:pointer;">
                {{ showReminderInput() ? 'Close' : '+ Add' }}
              </button>
            </div>

            @if (showReminderInput()) {
              <div class="flex items-center gap-2 mb-3">
                <input type="text" placeholder="Reminder text…"
                  [value]="reminderText()"
                  (input)="reminderText.set($any($event.target).value)"
                  (keydown.enter)="addReminder()"
                  style="flex:1;padding:8px 12px;border-radius:10px;border:1px solid var(--color-border);background:var(--color-surface);font-size:0.8125rem;outline:none;color:var(--color-text-primary);" />
                <button type="button" (click)="addReminder()"
                  style="padding:8px 14px;border-radius:10px;background:#6366F1;color:#fff;border:none;cursor:pointer;font-size:0.8125rem;font-weight:600;">
                  Save
                </button>
              </div>
            }

            @if (selectedDateReminders().length === 0 && !showReminderInput()) {
              <p class="text-xs py-1" style="color:var(--color-text-muted);">No reminders. Click "+ Add" to set one.</p>
            }

            <div class="space-y-1.5">
              @for (r of selectedDateReminders(); track r.id) {
                <div class="flex items-center justify-between rounded-xl px-3 py-2.5"
                  style="background:rgba(99,102,241,0.06);border:1px solid rgba(99,102,241,0.12);">
                  <div class="flex items-center gap-2">
                    <span class="text-sm">⏰</span>
                    <span class="text-sm" style="color:var(--color-text-primary);">{{ r.text }}</span>
                  </div>
                  <button type="button" (click)="removeReminder(r.id)"
                    class="w-5 h-5 flex items-center justify-center rounded-md"
                    style="color:var(--color-text-muted);background:var(--color-bg-secondary);border:none;cursor:pointer;">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              }
            </div>
          </div>

          <!-- Empty state when nothing for the day -->
          @if (!selectedDayData() && selectedDateNotes().length === 0 && selectedDateReminders().length === 0 && selectedDateAttachments().length === 0) {
            <div class="text-center py-6">
              <p class="text-2xl mb-2">📅</p>
              <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">Nothing recorded yet</p>
              <p class="text-xs mt-1" style="color:var(--color-text-muted);">Add an expense, income, note or reminder for this day.</p>
            </div>
          }

          <!-- Bottom padding for safe area -->
          <div style="height:16px;"></div>
        </div>
      </div>
    }

    <style>
      @keyframes calSpin    { to { transform: rotate(360deg); } }
      @keyframes calFadeIn  { from { opacity: 0; } to { opacity: 1; } }
      @keyframes calSlideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }

      .cal-backdrop {
        position: fixed; inset: 0; z-index: 48;
        background: rgba(0,0,0,0.45);
        backdrop-filter: blur(4px);
        animation: calFadeIn 0.2s ease both;
      }
      .cal-sheet {
        position: fixed; bottom: 0; left: 0; right: 0; z-index: 49;
        border-radius: 24px 24px 0 0;
        max-height: 82vh;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-bottom: none;
        box-shadow: 0 -16px 64px rgba(0,0,0,0.28);
        display: flex; flex-direction: column;
        animation: calSlideUp 0.32s cubic-bezier(0.34, 1.04, 0.64, 1) both;
      }
      .cal-sheet-body {
        flex: 1; overflow-y: auto; padding: 16px 20px 0;
        -webkit-overflow-scrolling: touch;
      }
      .cal-section-label {
        font-size: 0.6875rem; font-weight: 700; text-transform: uppercase;
        letter-spacing: 0.07em; color: var(--color-text-muted); margin-bottom: 8px;
      }
    </style>
  `,
})
export class CalendarComponent implements OnInit {
  private readonly calendarService = inject(CalendarService);
  private readonly notesService    = inject(NotesService);
  readonly attSvc                  = inject(AttachmentService);
  private readonly toast           = inject(ToastService);
  private readonly router          = inject(Router);

  readonly WEEKDAYS    = WEEKDAYS;
  readonly MONTH_NAMES = MONTH_NAMES;

  private readonly today = new Date();
  readonly currentYear   = signal(this.today.getFullYear());
  readonly currentMonth  = signal(this.today.getMonth() + 1);

  readonly isLoading  = signal(false);
  readonly dayData    = signal<Record<string, DayFinancialData>>({});
  readonly selectedDate = signal<string | null>(null);
  readonly allNotes   = signal<Note[]>([]);
  readonly reminders  = signal<CalendarReminder[]>(this.loadReminders());
  readonly showReminderInput = signal(false);
  readonly reminderText = signal('');

  // Note picker
  readonly showNotePicker  = signal(false);
  notePickerSearch = '';

  // Attachment picker
  readonly showAttachmentPicker = signal(false);
  readonly isLoadingAttachments = signal(false);
  readonly allAttachments = signal<Attachment[]>([]);
  attPickerSearch = '';

  // Calendar ↔ attachment links (stored in localStorage)
  readonly calAttLinks = signal<Record<string, string[]>>(this.loadCalAttLinks());

  // ── Computed ──────────────────────────────────────────────────────────────

  readonly selectedDayData = computed(() => {
    const d = this.selectedDate();
    return d ? (this.dayData()[d] ?? null) : null;
  });

  readonly notesByDate = computed<Record<string, Note[]>>(() => {
    const map: Record<string, Note[]> = {};
    for (const note of this.allNotes()) {
      if (note.linkedDate) {
        if (!map[note.linkedDate]) map[note.linkedDate] = [];
        map[note.linkedDate].push(note);
      }
    }
    return map;
  });

  readonly remindersByDate = computed<Record<string, CalendarReminder[]>>(() => {
    const map: Record<string, CalendarReminder[]> = {};
    for (const r of this.reminders()) {
      if (!map[r.date]) map[r.date] = [];
      map[r.date].push(r);
    }
    return map;
  });

  readonly selectedDayItems = computed(() => {
    const d = this.selectedDate();
    return d ? (this.dayData()[d]?.items ?? []) : [];
  });

  readonly selectedDateNotes = computed(() => {
    const d = this.selectedDate();
    return d ? (this.notesByDate()[d] ?? []) : [];
  });

  readonly selectedDateReminders = computed(() => {
    const d = this.selectedDate();
    return d ? (this.remindersByDate()[d] ?? []) : [];
  });

  readonly selectedDateAttachments = computed(() => {
    const d = this.selectedDate();
    if (!d) return [];
    const ids = this.calAttLinks()[d] ?? [];
    return this.allAttachments().filter(a => ids.includes(a._id));
  });

  readonly filteredPickableNotes = computed(() => {
    const d = this.selectedDate();
    const linked = new Set(d ? (this.notesByDate()[d] ?? []).map(n => n._id) : []);
    const q = this.notePickerSearch.toLowerCase();
    return this.allNotes().filter(n => {
      if (linked.has(n._id)) return false;
      if (q) {
        const plain = n.content.replace(/<[^>]+>/g, '').toLowerCase();
        return plain.includes(q);
      }
      return true;
    }).slice(0, 20);
  });

  readonly filteredPickableAttachments = computed(() => {
    const d = this.selectedDate();
    const linked = new Set(d ? (this.calAttLinks()[d] ?? []) : []);
    const q = this.attPickerSearch.toLowerCase();
    return this.allAttachments().filter(a => {
      if (linked.has(a._id)) return false;
      if (a.entityType === 'vault') return false;
      if (q) return a.originalName.toLowerCase().includes(q);
      return true;
    }).slice(0, 30);
  });

  readonly calendarDays = computed<CalendarDay[]>(() => {
    const year  = this.currentYear();
    const month = this.currentMonth();
    const firstDay = new Date(year, month - 1, 1);
    const lastDay  = new Date(year, month, 0);
    const todayStr = localDateStr(this.today);
    const days: CalendarDay[] = [];

    for (let i = 0; i < firstDay.getDay(); i++) {
      const d = new Date(firstDay);
      d.setDate(d.getDate() - (firstDay.getDay() - i));
      const ds = localDateStr(d);
      days.push({ date: d, dateStr: ds, isCurrentMonth: false, isToday: ds === todayStr, data: this.dayData()[ds] ?? null });
    }

    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d  = new Date(year, month - 1, i);
      const ds = localDateStr(d);
      days.push({ date: d, dateStr: ds, isCurrentMonth: true, isToday: ds === todayStr, data: this.dayData()[ds] ?? null });
    }

    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d  = new Date(lastDay);
      d.setDate(d.getDate() + i);
      const ds = localDateStr(d);
      days.push({ date: d, dateStr: ds, isCurrentMonth: false, isToday: ds === todayStr, data: this.dayData()[ds] ?? null });
    }

    return days;
  });

  readonly monthSummary = computed(() => {
    return Object.values(this.dayData()).reduce(
      (acc, d) => ({ expenses: acc.expenses + d.expenses, income: acc.income + d.income, subscriptions: acc.subscriptions + d.subscriptions }),
      { expenses: 0, income: 0, subscriptions: 0 }
    );
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadMonth();
    this.notesService.getAll().subscribe({ next: notes => this.allNotes.set(notes) });
  }

  // ── Reminders ─────────────────────────────────────────────────────────────

  private loadReminders(): CalendarReminder[] {
    try { return JSON.parse(localStorage.getItem(REMINDERS_KEY) ?? '[]'); }
    catch { return []; }
  }

  private saveReminders(): void {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(this.reminders()));
  }

  addReminder(): void {
    const text = this.reminderText().trim();
    const date = this.selectedDate();
    if (!text || !date) return;
    this.reminders.update(rs => [...rs, { id: Date.now().toString(), date, text, ts: Date.now() }]);
    this.saveReminders();
    this.reminderText.set('');
    this.showReminderInput.set(false);
    this.toast.success(`⏰ Reminder set for ${date}`);
  }

  removeReminder(id: string): void {
    this.reminders.update(rs => rs.filter(r => r.id !== id));
    this.saveReminders();
  }

  // ── Note linking ──────────────────────────────────────────────────────────

  linkNote(note: Note): void {
    const date = this.selectedDate();
    if (!date) return;
    this.notesService.update(note._id, { linkedDate: date }).subscribe({
      next: (updated) => {
        this.allNotes.update(ns => ns.map(n => n._id === updated._id ? updated : n));
        this.showNotePicker.set(false);
        this.notePickerSearch = '';
        this.toast.success('📝 Note linked to this date');
      },
      error: () => this.toast.error('Failed to link note'),
    });
  }

  unlinkNote(note: Note): void {
    // Send empty string so PATCH actually clears the field on the server
    this.notesService.update(note._id, { linkedDate: '' } as Partial<Note>).subscribe({
      next: () => {
        this.allNotes.update(ns => ns.map(n => n._id === note._id ? { ...n, linkedDate: undefined } : n));
        this.toast.success('Note unlinked');
      },
      error: () => this.toast.error('Failed to unlink note'),
    });
  }

  // ── Attachment linking ────────────────────────────────────────────────────

  private loadCalAttLinks(): Record<string, string[]> {
    try { return JSON.parse(localStorage.getItem(CAL_ATT_LINK_KEY) ?? '{}'); }
    catch { return {}; }
  }

  private saveCalAttLinks(): void {
    localStorage.setItem(CAL_ATT_LINK_KEY, JSON.stringify(this.calAttLinks()));
  }

  toggleAttachmentPicker(): void {
    const opening = !this.showAttachmentPicker();
    this.showAttachmentPicker.set(opening);
    if (opening && this.allAttachments().length === 0) {
      this.isLoadingAttachments.set(true);
      this.attSvc.getAll().subscribe({
        next: (atts) => { this.allAttachments.set(atts); this.isLoadingAttachments.set(false); },
        error: () => { this.isLoadingAttachments.set(false); this.toast.error('Failed to load attachments'); },
      });
    }
  }

  linkAttachment(att: Attachment): void {
    const date = this.selectedDate();
    if (!date) return;
    this.calAttLinks.update(links => {
      const ids = links[date] ?? [];
      if (ids.includes(att._id)) return links;
      return { ...links, [date]: [...ids, att._id] };
    });
    this.saveCalAttLinks();
    this.showAttachmentPicker.set(false);
    this.attPickerSearch = '';
    this.toast.success(`📎 "${att.originalName}" linked to ${date}`);
  }

  unlinkAttachment(attId: string): void {
    const date = this.selectedDate();
    if (!date) return;
    this.calAttLinks.update(links => ({
      ...links,
      [date]: (links[date] ?? []).filter(id => id !== attId),
    }));
    this.saveCalAttLinks();
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  notePreview(html: string): string {
    const plain = html.replace(/<[^>]+>/g, '').trim();
    return plain.length > 100 ? plain.slice(0, 100) + '…' : plain || '(empty note)';
  }

  attIcon(mimeType: string): string {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType === 'application/pdf') return '📄';
    if (mimeType.startsWith('audio/')) return '🎵';
    if (mimeType.startsWith('video/')) return '🎬';
    if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
    return '📎';
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  prevMonth(): void {
    const m = this.currentMonth() - 1;
    if (m < 1) { this.currentMonth.set(12); this.currentYear.update(y => y - 1); }
    else { this.currentMonth.set(m); }
    this.closeSheet();
    this.loadMonth();
  }

  nextMonth(): void {
    const m = this.currentMonth() + 1;
    if (m > 12) { this.currentMonth.set(1); this.currentYear.update(y => y + 1); }
    else { this.currentMonth.set(m); }
    this.closeSheet();
    this.loadMonth();
  }

  goToday(): void {
    this.currentYear.set(this.today.getFullYear());
    this.currentMonth.set(this.today.getMonth() + 1);
    this.closeSheet();
    this.loadMonth();
  }

  selectDay(day: CalendarDay): void {
    if (!day.isCurrentMonth) return;
    if (this.selectedDate() === day.dateStr) { this.closeSheet(); return; }
    this.selectedDate.set(day.dateStr);
    this.showNotePicker.set(false);
    this.showAttachmentPicker.set(false);
    this.showReminderInput.set(false);
    this.notePickerSearch = '';
    this.attPickerSearch  = '';
  }

  closeSheet(): void {
    this.selectedDate.set(null);
    this.showNotePicker.set(false);
    this.showAttachmentPicker.set(false);
    this.showReminderInput.set(false);
  }

  private loadMonth(): void {
    this.isLoading.set(true);
    this.dayData.set({});
    this.calendarService.getMonthData(this.currentYear(), this.currentMonth()).subscribe({
      next:  (data) => { this.dayData.set(data); this.isLoading.set(false); },
      error: () => { this.toast.error('Failed to load calendar data'); this.isLoading.set(false); },
    });
  }
}
