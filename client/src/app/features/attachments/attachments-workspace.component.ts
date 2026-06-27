import {
  Component, inject, signal, computed, OnInit, ViewChild, ElementRef,
} from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import {
  AttachmentService, Attachment, AttachmentEntityType,
} from './attachment.service';
import { ToastService } from '../../core/services/toast.service';
import { MediaPreviewComponent, MediaFile } from '../../shared/components/media-preview/media-preview.component';
import { DatePickerComponent } from '../../shared/components/date-picker/date-picker.component';
import { SelectDropdownComponent, SelectOption } from '../../shared/components/select-dropdown/select-dropdown.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

type ViewMode = 'grid' | 'list';
type FilterType = 'all' | AttachmentEntityType;
type SortKey = 'date_desc' | 'date_asc' | 'name' | 'size';

const TYPE_LABELS: Record<string, string> = {
  expense: 'Expenses', income: 'Income', transfer: 'Transfers',
  note: 'Notes', vault: 'Vault', workspace: 'Workspace', all: 'All Files',
};
const TYPE_COLORS: Record<string, string> = {
  expense: '#FF5C5C', income: '#10B981', transfer: '#8B5CF6',
  note: '#D97706', vault: '#6366F1', workspace: '#0EA5E9',
};

@Component({
  selector: 'app-attachments-workspace',
  standalone: true,
  imports: [TitleCasePipe, MediaPreviewComponent, FormsModule, ReactiveFormsModule, DatePickerComponent, SelectDropdownComponent, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Header ── -->
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p style="font-size:0.7rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF5C5C;margin-bottom:4px;">File Manager</p>
          <h1 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.75rem;color:var(--color-text-primary);letter-spacing:-0.03em;line-height:1.1;">
            Attachments
          </h1>
          <p class="mt-1 text-sm" style="color:var(--color-text-muted);">
            {{ totalCount() }} files · {{ totalSizeFmt() }}
          </p>
        </div>
        <!-- Upload + View toggle -->
        <div class="flex items-center gap-2">
          <!-- Upload button -->
          <button (click)="openUploadModal()"
            style="display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;border:none;cursor:pointer;font-size:0.8125rem;font-weight:600;background:#FF5C5C;color:#fff;transition:background 0.15s;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            Upload
          </button>
          <div class="flex rounded-xl overflow-hidden" style="border:1px solid var(--color-border);">
            <button (click)="viewMode.set('grid')"
              [style.background]="viewMode() === 'grid' ? 'var(--color-bg-secondary)' : 'transparent'"
              style="padding:8px 12px;border:none;cursor:pointer;color:var(--color-text-muted);transition:all 0.12s;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
              </svg>
            </button>
            <button (click)="viewMode.set('list')"
              [style.background]="viewMode() === 'list' ? 'var(--color-bg-secondary)' : 'transparent'"
              style="padding:8px 12px;border:none;cursor:pointer;color:var(--color-text-muted);border-left:1px solid var(--color-border);transition:all 0.12s;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
                <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- ── Toolbar: search + filter ── -->
      <div class="flex items-center gap-3 flex-wrap">
        <!-- Search -->
        <div style="position:relative;flex:1;min-width:200px;">
          <svg style="position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--color-text-muted);" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            placeholder="Search files…"
            style="width:100%;padding:9px 12px 9px 32px;border-radius:12px;border:1px solid var(--color-border);background:var(--color-surface);font-size:0.875rem;outline:none;color:var(--color-text-primary);"
          />
        </div>

        <!-- Date range -->
        <div class="flex items-center gap-1.5" style="flex-shrink:0;">
          <input type="date" [value]="dateFrom()" (input)="dateFrom.set($any($event.target).value)"
            ftTip="From date" class="aw-date" aria-label="From date" />
          <span style="color:var(--color-text-muted);font-size:0.75rem;">→</span>
          <input type="date" [value]="dateTo()" (input)="dateTo.set($any($event.target).value)"
            ftTip="To date" class="aw-date" aria-label="To date" />
        </div>

        <!-- Sort -->
        <div style="width:160px;flex-shrink:0;">
          <app-select-dropdown [options]="sortOptions" accent="#FF5C5C" [allowEmpty]="false"
            [ngModel]="sortBy()" (changed)="sortBy.set($any($event))" />
        </div>
      </div>

      <!-- Type filter pills -->
      <div class="flex items-center gap-2 flex-wrap">
        @for (f of filterOptions; track f) {
          <button
            (click)="activeFilter.set(f)"
            [style.background]="activeFilter() === f ? typeColor(f) + '18' : 'var(--color-surface)'"
            [style.color]="activeFilter() === f ? typeColor(f) : 'var(--color-text-muted)'"
            [style.border]="activeFilter() === f ? '1px solid ' + typeColor(f) + '40' : '1px solid var(--color-border)'"
            style="padding:6px 14px;border-radius:999px;font-size:0.8125rem;font-weight:600;cursor:pointer;transition:all 0.12s;white-space:nowrap;">
            {{ typeLabel(f) }}
            <span style="margin-left:4px;font-weight:400;opacity:0.7;">{{ countByType(f) }}</span>
          </button>
        }
        @if (isFiltered()) {
          <button (click)="clearFilters()"
            style="padding:6px 12px;border-radius:999px;font-size:0.8125rem;font-weight:600;cursor:pointer;background:none;border:1px dashed var(--color-border);color:var(--color-text-muted);">
            Clear
          </button>
          <span style="margin-left:auto;font-size:0.8125rem;color:var(--color-text-muted);">
            {{ filteredAttachments().length }} of {{ totalCount() }} · {{ filteredSizeFmt() }}
          </span>
        }
      </div>

      <!-- ── Loading ── -->
      @if (isLoading()) {
        <div class="flex items-center justify-center py-16" style="color:var(--color-text-muted);">
          <span style="width:24px;height:24px;border:2px solid var(--color-border);border-top-color:#FF5C5C;border-radius:50%;animation:spin 0.7s linear infinite;display:inline-block;margin-right:12px;"></span>
          Loading attachments…
        </div>
      }

      <!-- ── Empty ── -->
      @if (!isLoading() && filteredAttachments().length === 0) {
        <div class="text-center py-16" style="color:var(--color-text-muted);">
          <div style="font-size:3rem;margin-bottom:12px;">📎</div>
          <p style="font-weight:600;margin-bottom:4px;">No attachments found</p>
          <p style="font-size:0.875rem;">Attach files to expenses, notes, or vault entries to see them here.</p>
        </div>
      }

      <!-- ── Grid view ── -->
      @if (!isLoading() && filteredAttachments().length > 0 && viewMode() === 'grid') {
        <div class="aw-grid">
          @for (att of filteredAttachments(); track att._id) {
            <div class="aw-card" ftClickable [attr.aria-label]="'Preview ' + att.originalName" (click)="preview(att)">
              <!-- Thumbnail -->
              <div class="aw-card__thumb">
                @if (svc.isImage(att.mimeType)) {
                  <img [src]="svc.resolveUrl(att.url)" [alt]="att.originalName" style="width:100%;height:100%;object-fit:cover;" />
                } @else {
                  <span class="aw-card__icon">{{ fileIcon(att.mimeType) }}</span>
                }
              </div>
              <!-- Info -->
              <div class="aw-card__info">
                <p class="aw-card__name" [title]="att.originalName">{{ att.originalName }}</p>
                <div class="aw-card__meta">
                  <span class="aw-badge" [style.background]="typeColor(att.entityType) + '18'" [style.color]="typeColor(att.entityType)">
                    {{ typeLabel(att.entityType) }}
                  </span>
                  <span>{{ svc.formatSize(att.size) }}</span>
                </div>
              </div>
              <!-- Calendar link (non-vault) -->
              @if (att.entityType !== 'vault') {
                <button class="aw-card__cal"
                  (click)="isLinkedToCalendar(att._id) ? unlinkFromCalendar(att._id, $event) : openCalLink(att, $event)"
                  [ftTip]="isLinkedToCalendar(att._id) ? 'Remove calendar link' : 'Link to calendar date'">
                  {{ isLinkedToCalendar(att._id) ? '📅✓' : '📅' }}
                </button>
              }
              <!-- Move to vault (non-vault files) / Move out of vault (vault files) -->
              @if (att.entityType !== 'vault') {
                <button class="aw-card__vault" (click)="moveToVault(att, $event)" ftTip="Move to Vault">🔐</button>
              } @else {
                <button class="aw-card__unvault" (click)="moveOutOfVault(att, $event)" ftTip="Move out of Vault">📤</button>
              }
              <!-- Delete -->
              <button class="aw-card__del" (click)="remove(att, $event)" ftTip="Delete">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          }
        </div>
      }

      <!-- ── List view ── -->
      @if (!isLoading() && filteredAttachments().length > 0 && viewMode() === 'list') {
        <div class="aw-list">
          <!-- Header -->
          <div class="aw-list__header">
            <span style="flex:1;">Name</span>
            <span style="width:90px;">Type</span>
            <span style="width:80px;text-align:right;">Size</span>
            <span style="width:36px;"></span>
          </div>
          @for (att of filteredAttachments(); track att._id) {
            <div class="aw-list__row" ftClickable [attr.aria-label]="'Preview ' + att.originalName" (click)="preview(att)">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
                <span class="aw-list__icon">{{ fileIcon(att.mimeType) }}</span>
                <span class="aw-list__name">{{ att.originalName }}</span>
              </div>
              <span class="aw-badge" style="width:90px;" [style.background]="typeColor(att.entityType) + '18'" [style.color]="typeColor(att.entityType)">
                {{ typeLabel(att.entityType) }}
              </span>
              <span style="width:80px;text-align:right;font-size:0.75rem;color:var(--color-text-muted);">{{ svc.formatSize(att.size) }}</span>
              <div style="width:92px;display:flex;gap:4px;justify-content:flex-end;">
                @if (att.entityType !== 'vault') {
                  <button class="aw-card__cal" style="width:28px;opacity:1;position:static;"
                    (click)="isLinkedToCalendar(att._id) ? unlinkFromCalendar(att._id, $event) : openCalLink(att, $event)"
                    [ftTip]="isLinkedToCalendar(att._id) ? 'Remove calendar link' : 'Link to calendar'">
                    {{ isLinkedToCalendar(att._id) ? '📅✓' : '📅' }}
                  </button>
                }
                @if (att.entityType !== 'vault') {
                  <button class="aw-card__vault" style="width:28px;" (click)="moveToVault(att, $event)" ftTip="Move to Vault">🔐</button>
                } @else {
                  <button class="aw-card__unvault" style="width:28px;" (click)="moveOutOfVault(att, $event)" ftTip="Move out of Vault">📤</button>
                }
                <button class="aw-card__del" style="width:28px;" (click)="remove(att, $event)" ftTip="Delete">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Rich preview -->
      <app-media-preview [file]="previewFile()" (closed)="previewAtt.set(null)" />
    </div>

    <!-- ── Direct Upload Modal ── -->
    @if (showUploadModal()) {
      <div class="aw-modal-backdrop" (click)="closeUploadModal()">
        <div class="aw-modal" style="width:380px;" (click)="$event.stopPropagation()">
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:4px;">
            📎 Upload Attachment
          </h3>
          <p style="font-size:0.8125rem;color:var(--color-text-muted);margin-bottom:16px;">
            Upload a file and optionally link it to an entity.
          </p>

          <!-- File drop zone -->
          <div class="aw-upload-zone"
            [class.aw-upload-zone--active]="uploadDragging()"
            ftClickable aria-label="Choose a file to upload"
            (click)="uploadFileInput.click()"
            (dragover)="$event.preventDefault(); uploadDragging.set(true)"
            (dragleave)="uploadDragging.set(false)"
            (drop)="onUploadDrop($event)">
            @if (uploadFile()) {
              <span style="font-size:1.5rem;">{{ fileIcon(uploadFile()!.type) }}</span>
              <span style="font-size:0.8125rem;font-weight:600;color:var(--color-text-primary);">{{ uploadFile()!.name }}</span>
              <span style="font-size:0.75rem;color:var(--color-text-muted);">{{ svc.formatSize(uploadFile()!.size) }}</span>
            } @else {
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <span style="font-size:0.8125rem;color:var(--color-text-muted);">Drop file or click to choose</span>
              <span style="font-size:0.75rem;color:var(--color-text-muted);">Images, Audio, Video, PDF, Docs · max 50 MB</span>
            }
          </div>
          <input #uploadFileInput type="file" accept="image/*,audio/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt" style="display:none;"
            (change)="onUploadFileChange($event)" />

          <!-- Entity type selector -->
          <div style="margin-top:14px;">
            <label style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.06em;display:block;margin-bottom:6px;">Link to</label>
            <div class="aw-entity-pills">
              @for (opt of uploadEntityOptions; track opt.value) {
                <button (click)="uploadEntityType.set(opt.value)"
                  [style.background]="uploadEntityType() === opt.value ? opt.color + '18' : 'var(--color-surface)'"
                  [style.color]="uploadEntityType() === opt.value ? opt.color : 'var(--color-text-muted)'"
                  [style.border]="uploadEntityType() === opt.value ? '1px solid ' + opt.color + '40' : '1px solid var(--color-border)'"
                  class="aw-entity-pill">
                  {{ opt.label }}
                </button>
              }
            </div>
          </div>

          <!-- Note: entity ID is auto-generated for workspace/standalone uploads -->
          @if (uploadEntityType() !== 'workspace') {
            <div style="margin-top:10px;">
              <label style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.06em;display:block;margin-bottom:6px;">
                {{ uploadEntityType() | titlecase }} ID <span style="font-weight:400;opacity:0.6;">(optional)</span>
              </label>
              <input
                [value]="uploadEntityId()"
                (input)="uploadEntityId.set($any($event.target).value)"
                placeholder="Paste a record ID or leave blank"
                style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--color-border);background:var(--color-bg);font-size:0.8125rem;outline:none;color:var(--color-text-primary);box-sizing:border-box;"
              />
              <p style="font-size:0.6875rem;color:var(--color-text-muted);margin-top:4px;">Leave blank to keep unlinked in Workspace.</p>
            </div>
          }

          @if (uploadError()) {
            <p style="font-size:0.75rem;color:#EF4444;margin-top:8px;">{{ uploadError() }}</p>
          }

          <div style="display:flex;gap:8px;margin-top:16px;">
            <button class="aw-modal-btn aw-modal-btn--cancel" (click)="closeUploadModal()">Cancel</button>
            <button class="aw-modal-btn aw-modal-btn--confirm" [disabled]="!uploadFile() || isUploading()" (click)="doUpload()">
              @if (isUploading()) { <span class="aw-mini-spin">⟳</span> Uploading… } @else { Upload }
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ── Move to Vault PIN modal ── -->
    @if (vaultMoveTarget()) {
      <div class="aw-modal-backdrop" (click)="cancelVaultMove()">
        <div class="aw-modal" (click)="$event.stopPropagation()">
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:4px;">
            🔐 Move to Vault
          </h3>
          <p style="font-size:0.8125rem;color:var(--color-text-muted);margin-bottom:16px;">
            Enter your 6-digit vault PIN to encrypt this file into the vault.
          </p>
          <input class="aw-pin-input" type="password" maxlength="6" inputmode="numeric"
            [ngModel]="vaultPinInput" (ngModelChange)="vaultPinInput = $event"
            placeholder="••••••" (keydown.enter)="confirmVaultMove()" />
          @if (vaultPinError()) {
            <p style="font-size:0.75rem;color:#EF4444;margin:6px 0 0;">{{ vaultPinError() }}</p>
          }
          <div style="display:flex;gap:8px;margin-top:14px;">
            <button class="aw-modal-btn aw-modal-btn--cancel" (click)="cancelVaultMove()">Cancel</button>
            <button class="aw-modal-btn aw-modal-btn--confirm" [disabled]="(vaultPinInput?.length ?? 0) < 6 || isMoving()" (click)="confirmVaultMove()">
              @if (isMoving()) { <span class="aw-mini-spin">⟳</span> } @else { Move to Vault }
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ── Link to Calendar modal ── -->
    @if (calLinkTarget()) {
      <div class="aw-modal-backdrop" (click)="cancelCalLink()">
        <div class="aw-modal" style="width:340px;" (click)="$event.stopPropagation()">
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:4px;">
            📅 Link to Calendar
          </h3>
          <p style="font-size:0.8125rem;color:var(--color-text-muted);margin-bottom:16px;">
            Choose a date to pin <strong>{{ calLinkTarget()!.originalName }}</strong> on your financial calendar.
          </p>
          <app-date-picker
            [formControl]="calLinkControl"
            placeholder="Pick a date…"
          />
          @if (calLinkError()) {
            <p style="font-size:0.75rem;color:#EF4444;margin-top:6px;">{{ calLinkError() }}</p>
          }
          <div style="display:flex;gap:8px;margin-top:16px;">
            <button class="aw-modal-btn aw-modal-btn--cancel" (click)="cancelCalLink()">Cancel</button>
            <button class="aw-modal-btn aw-modal-btn--confirm" style="background:#6366F1;border-color:#6366F1;"
              [disabled]="!calLinkControl.value" (click)="confirmCalLink()">
              📅 Link to {{ calLinkControl.value || 'date' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ── Move out of Vault PIN modal ── -->
    @if (vaultMoveOutTarget()) {
      <div class="aw-modal-backdrop" (click)="cancelVaultMoveOut()">
        <div class="aw-modal" (click)="$event.stopPropagation()">
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:4px;">
            📤 Move out of Vault
          </h3>
          <p style="font-size:0.8125rem;color:var(--color-text-muted);margin-bottom:16px;">
            Confirm your vault PIN to move <strong>{{ vaultMoveOutTarget()!.originalName }}</strong> back to the workspace.
          </p>
          <input class="aw-pin-input" type="password" maxlength="6" inputmode="numeric"
            [ngModel]="vaultPinInput" (ngModelChange)="vaultPinInput = $event"
            placeholder="••••••" (keydown.enter)="confirmVaultMoveOut()" />
          @if (vaultPinError()) {
            <p style="font-size:0.75rem;color:#EF4444;margin:6px 0 0;">{{ vaultPinError() }}</p>
          }
          <div style="display:flex;gap:8px;margin-top:14px;">
            <button class="aw-modal-btn aw-modal-btn--cancel" (click)="cancelVaultMoveOut()">Cancel</button>
            <button class="aw-modal-btn aw-modal-btn--confirm" style="background:#10B981;border-color:#10B981;"
              [disabled]="(vaultPinInput?.length ?? 0) < 6 || isMoving()" (click)="confirmVaultMoveOut()">
              @if (isMoving()) { <span class="aw-mini-spin">⟳</span> } @else { Move to Workspace }
            </button>
          </div>
        </div>
      </div>
    }

    <style>
      @keyframes spin { to { transform: rotate(360deg); } }

      .aw-date {
        padding: 7px 10px; border-radius: 10px; border: 1px solid var(--color-border);
        background: var(--color-surface); color: var(--color-text-primary);
        font-size: 0.8125rem; outline: none; transition: border-color 0.15s, box-shadow 0.15s;
      }
      .aw-date:focus { border-color: #FF5C5C; box-shadow: 0 0 0 3px color-mix(in srgb, #FF5C5C 13%, transparent); }

      /* Grid */
      .aw-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: 14px;
      }
      .aw-card {
        position: relative; border-radius: 14px; overflow: hidden;
        border: 1px solid var(--color-border); background: var(--color-surface);
        cursor: pointer; transition: box-shadow 0.15s, border-color 0.15s;
      }
      .aw-card:hover { box-shadow: 0 6px 20px rgba(0,0,0,0.1); border-color: rgba(255,92,92,0.25); }
      .aw-card__thumb {
        height: 110px; background: var(--color-bg-secondary);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
      }
      .aw-card__icon { font-size: 2.25rem; }
      .aw-card__info { padding: 10px; }
      .aw-card__name {
        font-size: 0.8125rem; font-weight: 600; color: var(--color-text-primary);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;
        margin-bottom: 4px;
      }
      .aw-card__meta {
        display: flex; align-items: center; gap: 6px;
        font-size: 0.6875rem; color: var(--color-text-muted);
      }
      .aw-card__del {
        position: absolute; top: 6px; right: 6px;
        width: 22px; height: 22px; border-radius: 6px;
        background: rgba(0,0,0,0.55); border: none; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        color: #fff; opacity: 0; transition: opacity 0.15s;
      }
      .aw-card:hover .aw-card__del { opacity: 1; }
      .aw-card__del:hover { background: #EF4444; }
      .aw-card__cal {
        position: absolute; top: 6px; right: 58px;
        width: 22px; height: 22px; border-radius: 6px;
        background: rgba(14,165,233,0.75); border: none; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        font-size: 0.625rem; opacity: 0; transition: opacity 0.15s;
      }
      .aw-card:hover .aw-card__cal { opacity: 1; }
      .aw-card__cal:hover { background: #0EA5E9; }

      .aw-card__vault {
        position: absolute; top: 6px; right: 32px;
        width: 22px; height: 22px; border-radius: 6px;
        background: rgba(99,102,241,0.8); border: none; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        font-size: 0.65rem; opacity: 0; transition: opacity 0.15s;
      }
      .aw-card:hover .aw-card__vault { opacity: 1; }
      .aw-card__vault:hover { background: #6366F1; }
      .aw-card__unvault {
        position: absolute; top: 6px; right: 32px;
        width: 22px; height: 22px; border-radius: 6px;
        background: rgba(16,185,129,0.8); border: none; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        font-size: 0.65rem; opacity: 0; transition: opacity 0.15s;
      }
      .aw-card:hover .aw-card__unvault { opacity: 1; }
      .aw-card__unvault:hover { background: #10B981; }

      /* PIN Modal */
      .aw-modal-backdrop {
        position: fixed; inset: 0; background: rgba(0,0,0,0.5);
        backdrop-filter: blur(4px); z-index: 1000;
        display: flex; align-items: center; justify-content: center;
      }
      .aw-modal {
        background: var(--color-surface); border: 1.5px solid var(--color-border);
        border-radius: 16px; padding: 24px; width: 320px; max-width: 90vw;
        box-shadow: 0 24px 48px rgba(0,0,0,0.2);
        animation: aw-modal-in 0.2s cubic-bezier(0.34,1.3,0.64,1);
      }
      @keyframes aw-modal-in {
        from { transform: scale(0.92); opacity: 0; }
        to   { transform: scale(1);    opacity: 1; }
      }
      .aw-pin-input {
        width: 100%; padding: 10px 14px; border-radius: 10px;
        border: 1.5px solid var(--color-border);
        background: var(--color-bg); color: var(--color-text-primary);
        font-size: 1.25rem; letter-spacing: 0.25em; text-align: center;
        outline: none; transition: border-color 0.15s; box-sizing: border-box;
      }
      .aw-pin-input:focus { border-color: rgba(99,102,241,0.5); }
      .aw-modal-btn {
        flex: 1; padding: 9px 16px; border-radius: 10px;
        font-size: 0.875rem; font-weight: 600; cursor: pointer;
        border: 1.5px solid; transition: all 0.15s;
      }
      .aw-modal-btn--cancel {
        background: none; border-color: var(--color-border);
        color: var(--color-text-secondary);
      }
      .aw-modal-btn--cancel:hover { border-color: #EF4444; color: #EF4444; }
      .aw-modal-btn--confirm {
        background: #6366F1; border-color: #6366F1; color: #fff;
      }
      .aw-modal-btn--confirm:hover { background: #4f46e5; }
      .aw-modal-btn--confirm:disabled { opacity: 0.5; cursor: not-allowed; }
      .aw-mini-spin { display: inline-block; animation: spin 0.8s linear infinite; }

      /* Upload zone */
      .aw-upload-zone {
        border: 2px dashed var(--color-border); border-radius: 12px;
        padding: 20px; display: flex; flex-direction: column; align-items: center; gap: 6px;
        cursor: pointer; transition: border-color 0.15s, background 0.15s; text-align: center;
      }
      .aw-upload-zone:hover, .aw-upload-zone--active {
        border-color: #FF5C5C; background: rgba(255,92,92,0.04);
      }

      /* Entity link pills */
      .aw-entity-pills { display: flex; flex-wrap: wrap; gap: 6px; }
      .aw-entity-pill {
        padding: 4px 12px; border-radius: 999px; font-size: 0.75rem; font-weight: 600;
        cursor: pointer; transition: all 0.12s; white-space: nowrap;
      }

      /* Badge */
      .aw-badge {
        display: inline-block; padding: 2px 8px; border-radius: 999px;
        font-size: 0.6875rem; font-weight: 700; white-space: nowrap;
      }

      /* List */
      .aw-list { display: flex; flex-direction: column; border-radius: 14px; overflow: hidden; border: 1px solid var(--color-border); }
      .aw-list__header {
        display: flex; align-items: center; gap: 10px; padding: 10px 14px;
        background: var(--color-bg-secondary);
        font-size: 0.6875rem; font-weight: 700; text-transform: uppercase;
        letter-spacing: 0.06em; color: var(--color-text-muted);
        border-bottom: 1px solid var(--color-border);
      }
      .aw-list__row {
        display: flex; align-items: center; gap: 10px; padding: 10px 14px;
        background: var(--color-surface); cursor: pointer;
        border-bottom: 1px solid var(--color-border); transition: background 0.12s;
      }
      .aw-list__row:last-child { border-bottom: none; }
      .aw-list__row:hover { background: var(--color-bg-secondary); }
      .aw-list__icon { font-size: 1.25rem; flex-shrink: 0; }
      .aw-list__name {
        font-size: 0.875rem; font-weight: 500; color: var(--color-text-primary);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
    </style>
  `,
})
export class AttachmentsWorkspaceComponent implements OnInit {
  readonly svc   = inject(AttachmentService);
  private readonly toast = inject(ToastService);

  readonly viewMode    = signal<ViewMode>('grid');
  readonly searchQuery = signal('');
  readonly activeFilter = signal<FilterType>('all');
  readonly sortBy      = signal<SortKey>('date_desc');
  readonly dateFrom    = signal('');
  readonly dateTo      = signal('');
  readonly isLoading   = signal(false);
  readonly allAtts     = signal<Attachment[]>([]);
  readonly previewAtt  = signal<Attachment | null>(null);

  readonly sortOptions: SelectOption[] = [
    { value: 'date_desc', label: 'Newest first' },
    { value: 'date_asc', label: 'Oldest first' },
    { value: 'name', label: 'Name A–Z' },
    { value: 'size', label: 'Largest first' },
  ];

  readonly vaultMoveTarget    = signal<Attachment | null>(null);
  readonly vaultMoveOutTarget = signal<Attachment | null>(null);
  readonly vaultPinError      = signal('');
  readonly isMoving           = signal(false);
  vaultPinInput = '';

  // Calendar link
  private readonly CAL_ATT_LINK_KEY = 'ft_cal_attachment_links';
  readonly calLinkTarget  = signal<Attachment | null>(null);
  readonly calLinkControl = new FormControl('');
  readonly calLinkError   = signal('');
  readonly calAttLinks   = signal<Record<string, string[]>>(this.loadCalLinks());

  // Upload modal
  readonly showUploadModal  = signal(false);
  readonly uploadFile       = signal<File | null>(null);
  readonly uploadEntityType = signal<AttachmentEntityType>('workspace');
  readonly uploadEntityId   = signal('');
  readonly uploadDragging   = signal(false);
  readonly isUploading      = signal(false);
  readonly uploadError      = signal('');

  readonly uploadEntityOptions = [
    { value: 'workspace' as AttachmentEntityType, label: 'Workspace', color: '#0EA5E9' },
    { value: 'expense'   as AttachmentEntityType, label: 'Expense',   color: '#FF5C5C' },
    { value: 'income'    as AttachmentEntityType, label: 'Income',    color: '#10B981' },
    { value: 'transfer'  as AttachmentEntityType, label: 'Transfer',  color: '#8B5CF6' },
    { value: 'note'      as AttachmentEntityType, label: 'Note',      color: '#D97706' },
  ];

  readonly filterOptions: FilterType[] = ['all', 'expense', 'income', 'transfer', 'note', 'vault', 'workspace'];

  readonly filteredAttachments = computed(() => {
    const q = this.searchQuery().toLowerCase();
    const f = this.activeFilter();
    const from = this.dateFrom() ? new Date(this.dateFrom()).getTime() : null;
    const to = this.dateTo() ? new Date(this.dateTo()).getTime() + 86_399_999 : null; // include the whole "to" day
    let result = this.allAtts();
    if (f !== 'all') result = result.filter(a => a.entityType === f);
    if (q) result = result.filter(a => a.originalName.toLowerCase().includes(q));
    if (from !== null) result = result.filter(a => new Date(a.createdAt).getTime() >= from);
    if (to !== null) result = result.filter(a => new Date(a.createdAt).getTime() <= to);

    const sort = this.sortBy();
    return [...result].sort((a, b) => {
      switch (sort) {
        case 'name': return a.originalName.localeCompare(b.originalName);
        case 'size': return b.size - a.size;
        case 'date_asc': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  });

  readonly isFiltered = computed(() =>
    this.activeFilter() !== 'all' || !!this.searchQuery() || !!this.dateFrom() || !!this.dateTo()
  );

  readonly totalCount = computed(() => this.allAtts().length);
  readonly totalSizeFmt = computed(() => this.svc.formatSize(this.allAtts().reduce((s, a) => s + a.size, 0)));
  readonly filteredSizeFmt = computed(() => this.svc.formatSize(this.filteredAttachments().reduce((s, a) => s + a.size, 0)));

  clearFilters(): void {
    this.activeFilter.set('all');
    this.searchQuery.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
  }

  readonly previewFile = computed<MediaFile | null>(() => {
    const att = this.previewAtt();
    if (!att) return null;
    return { url: this.svc.resolveUrl(att.url), name: att.originalName, mimeType: att.mimeType, size: att.size };
  });

  ngOnInit(): void {
    this.isLoading.set(true);
    this.svc.getAll().subscribe({
      next: atts => { this.allAtts.set(atts); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load attachments'); },
    });
  }

  countByType(f: FilterType): number {
    if (f === 'all') return this.allAtts().length;
    return this.allAtts().filter(a => a.entityType === f).length;
  }

  typeLabel(type: string): string { return TYPE_LABELS[type] ?? type; }
  typeColor(type: string): string { return TYPE_COLORS[type] ?? '#6B7280'; }

  fileIcon(mimeType: string): string {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType.startsWith('audio/')) return '🎵';
    if (mimeType.startsWith('video/')) return '🎬';
    if (mimeType === 'application/pdf') return '📄';
    if (mimeType.includes('word')) return '📝';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return '📊';
    return '📎';
  }

  preview(att: Attachment): void { this.previewAtt.set(att); }

  moveToVault(att: Attachment, event: Event): void {
    event.stopPropagation();
    this.vaultMoveTarget.set(att);
    this.vaultPinInput = '';
    this.vaultPinError.set('');
  }

  cancelVaultMove(): void {
    this.vaultMoveTarget.set(null);
    this.vaultPinInput = '';
    this.vaultPinError.set('');
  }

  confirmVaultMove(): void {
    const att = this.vaultMoveTarget();
    if (!att || this.vaultPinInput.length < 6) return;

    const storedHash = localStorage.getItem('ft_vault_pin_sha256');
    if (!storedHash) {
      this.vaultPinError.set('No vault PIN set — unlock your vault first.');
      return;
    }

    this.isMoving.set(true);
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.vaultPinInput)).then(buf => {
      const hash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== storedHash) {
        this.vaultPinError.set('Incorrect PIN. Please try again.');
        this.isMoving.set(false);
        return;
      }
      const vaultEntityId = `vault-move-${Date.now()}`;
      this.svc.move(att._id, 'vault', vaultEntityId).subscribe({
        next: (updated) => {
          this.allAtts.update(a => a.map(x => x._id === att._id ? updated : x));
          this.isMoving.set(false);
          this.cancelVaultMove();
          this.toast.success('🔐 Moved to Vault');
        },
        error: () => {
          this.isMoving.set(false);
          this.toast.error('Failed to move to vault');
        },
      });
    });
  }

  // ── Upload modal methods ──────────────────────────────────────────────────

  openUploadModal(): void {
    this.uploadFile.set(null);
    this.uploadEntityType.set('workspace');
    this.uploadEntityId.set('');
    this.uploadError.set('');
    this.showUploadModal.set(true);
  }

  closeUploadModal(): void {
    this.showUploadModal.set(false);
  }

  onUploadFileChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.setUploadFile(file);
    (event.target as HTMLInputElement).value = '';
  }

  onUploadDrop(event: DragEvent): void {
    event.preventDefault();
    this.uploadDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.setUploadFile(file);
  }

  private setUploadFile(file: File): void {
    if (file.size > 50 * 1024 * 1024) {
      this.uploadError.set('File too large — maximum 50 MB allowed');
      return;
    }
    this.uploadError.set('');
    this.uploadFile.set(file);
  }

  doUpload(): void {
    const file = this.uploadFile();
    if (!file) return;

    const entityType = this.uploadEntityType();
    const entityId = this.uploadEntityId().trim() || (entityType === 'workspace' ? 'unlinked' : `upload-${Date.now()}`);

    this.isUploading.set(true);
    this.uploadError.set('');
    this.svc.upload(entityType, entityId, file).subscribe({
      next: (att) => {
        this.allAtts.update(a => [att, ...a]);
        this.isUploading.set(false);
        this.closeUploadModal();
        this.toast.success(`Uploaded: ${file.name}`);
      },
      error: (err: { error?: { error?: { message?: string } } }) => {
        this.isUploading.set(false);
        const msg = err?.error?.error?.message ?? 'Upload failed — please try again';
        this.uploadError.set(msg);
      },
    });
  }

  // ── Vault move-out methods ────────────────────────────────────────────────

  moveOutOfVault(att: Attachment, event: Event): void {
    event.stopPropagation();
    this.vaultMoveOutTarget.set(att);
    this.vaultPinInput = '';
    this.vaultPinError.set('');
  }

  cancelVaultMoveOut(): void {
    this.vaultMoveOutTarget.set(null);
    this.vaultPinInput = '';
    this.vaultPinError.set('');
  }

  confirmVaultMoveOut(): void {
    const att = this.vaultMoveOutTarget();
    if (!att || this.vaultPinInput.length < 6) return;

    const storedHash = localStorage.getItem('ft_vault_pin_sha256');
    if (!storedHash) {
      this.vaultPinError.set('No vault PIN set — unlock your vault first.');
      return;
    }

    this.isMoving.set(true);
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.vaultPinInput)).then(buf => {
      const hash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== storedHash) {
        this.vaultPinError.set('Incorrect PIN. Please try again.');
        this.isMoving.set(false);
        return;
      }
      this.svc.move(att._id, 'workspace', 'unlinked').subscribe({
        next: (updated) => {
          this.allAtts.update(a => a.map(x => x._id === att._id ? updated : x));
          this.isMoving.set(false);
          this.cancelVaultMoveOut();
          this.toast.success('📤 Moved to workspace');
        },
        error: () => {
          this.isMoving.set(false);
          this.toast.error('Failed to move out of vault');
        },
      });
    });
  }

  // ── Calendar link methods ─────────────────────────────────────────────────

  private loadCalLinks(): Record<string, string[]> {
    try { return JSON.parse(localStorage.getItem(this.CAL_ATT_LINK_KEY) ?? '{}'); }
    catch { return {}; }
  }

  private saveCalLinks(): void {
    localStorage.setItem(this.CAL_ATT_LINK_KEY, JSON.stringify(this.calAttLinks()));
  }

  isLinkedToCalendar(attId: string): boolean {
    return Object.values(this.calAttLinks()).some(ids => ids.includes(attId));
  }

  openCalLink(att: Attachment, event: Event): void {
    event.stopPropagation();
    if (att.entityType === 'vault') return;
    this.calLinkTarget.set(att);
    this.calLinkControl.setValue('');
    this.calLinkError.set('');
  }

  cancelCalLink(): void {
    this.calLinkTarget.set(null);
    this.calLinkControl.setValue('');
    this.calLinkError.set('');
  }

  confirmCalLink(): void {
    const att  = this.calLinkTarget();
    const date = this.calLinkControl.value ?? '';
    if (!att || !date) { this.calLinkError.set('Please pick a date.'); return; }
    this.calAttLinks.update(links => {
      const ids = links[date] ?? [];
      if (ids.includes(att._id)) return links;
      return { ...links, [date]: [...ids, att._id] };
    });
    this.saveCalLinks();
    this.toast.success(`📅 "${att.originalName}" linked to ${date}`);
    this.cancelCalLink();
  }

  unlinkFromCalendar(attId: string, event: Event): void {
    event.stopPropagation();
    this.calAttLinks.update(links => {
      const updated = { ...links };
      for (const date of Object.keys(updated)) {
        updated[date] = updated[date].filter(id => id !== attId);
        if (updated[date].length === 0) delete updated[date];
      }
      return updated;
    });
    this.saveCalLinks();
    this.toast.success('Calendar link removed');
  }

  remove(att: Attachment, event: Event): void {
    event.stopPropagation();
    this.svc.delete(att._id).subscribe({
      next: () => {
        this.allAtts.update(a => a.filter(x => x._id !== att._id));
        this.toast.success('Attachment deleted');
      },
      error: () => this.toast.error('Failed to delete attachment'),
    });
  }
}
