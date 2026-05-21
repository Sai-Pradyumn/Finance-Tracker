import {
  Component, inject, signal, computed, ElementRef, ViewChild, AfterViewChecked,
  SecurityContext,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { AiChatPanelService } from '../../../core/services/ai-chat-panel.service';
import { AiChatApiService, ChatHistoryEntry, PendingApproval } from '../../../core/services/ai-chat-api.service';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  html?: string;
  ts: Date;
  loading?: boolean;
  pendingApproval?: PendingApproval;
  approvalState?: 'pending' | 'approved' | 'rejected';
}

const QUICK_PROMPTS = [
  'How am I doing this month?',
  'Where am I overspending?',
  'Any savings tips?',
  'Show my top expenses',
  'Am I on track with my goals?',
];

@Component({
  selector: 'app-ai-chat',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    @if (isOpen()) {
      <div
        class="fixed z-50 flex flex-col rounded-2xl overflow-hidden"
        style="bottom:96px;right:16px;width:380px;height:560px;max-width:calc(100vw - 32px);background:var(--color-surface);border:1px solid var(--color-border);box-shadow:0 32px 80px rgba(0,0,0,0.35);"
        [style.bottom]="isMobile() ? '80px' : '96px'">

        <!-- Header -->
        <div class="flex items-center gap-3 px-4 py-3 flex-shrink-0"
          style="background:linear-gradient(135deg,#6366f1,#8b5cf6);border-bottom:1px solid rgba(255,255,255,0.1);">
          <div class="w-8 h-8 rounded-xl flex items-center justify-center text-lg" style="background:rgba(255,255,255,0.15);">🤖</div>
          <div class="flex-1">
            <p class="text-sm font-bold text-white">AI Copilot</p>
            <p class="text-[10px] text-white/70">Powered by Claude · Your personal finance assistant</p>
          </div>
          <div class="flex items-center gap-1.5">
            <button (click)="clearChat()"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition-opacity hover:opacity-100 opacity-70"
              style="background:rgba(255,255,255,0.15);"
              title="Clear chat">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
              </svg>
            </button>
            <button (click)="goToFullPage()"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition-opacity hover:opacity-100 opacity-70"
              style="background:rgba(255,255,255,0.15);"
              title="Open full page">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/>
                <line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>
              </svg>
            </button>
            <button (click)="close()"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition-opacity hover:opacity-100 opacity-70"
              style="background:rgba(255,255,255,0.15);">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Messages -->
        <div #messagesEl class="flex-1 overflow-y-auto px-4 py-3 space-y-3" style="scroll-behavior:smooth;">

          @if (messages().length === 0) {
            <div class="text-center py-4">
              <div class="text-3xl mb-2">👋</div>
              <p class="text-sm font-semibold" style="color:var(--color-text-primary);">Hi! I'm your AI Copilot</p>
              <p class="text-xs mt-1" style="color:var(--color-text-muted);">Ask me anything about your finances</p>
            </div>
            <div class="space-y-1.5">
              @for (prompt of QUICK_PROMPTS; track prompt) {
                <button type="button"
                  class="w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-all duration-150"
                  style="background:var(--color-bg-secondary);border:1px solid rgba(255,80,80,0.18);color:var(--color-text-secondary);"
                  onmouseenter="this.style.borderColor='#6366f1';this.style.color='#6366f1'"
                  onmouseleave="this.style.borderColor='rgba(255,80,80,0.18)';this.style.color='var(--color-text-secondary)'"
                  (click)="sendMessage(prompt)">
                  {{ prompt }}
                </button>
              }
            </div>
          }

          @for (msg of messages(); track msg.id) {
            <div class="flex flex-col" [class.items-end]="msg.role === 'user'">
              <div class="max-w-[85%] rounded-2xl px-3 py-2"
                [style.background]="msg.role === 'user' ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'var(--color-bg-secondary)'"
                [style.color]="msg.role === 'user' ? '#fff' : 'var(--color-text-primary)'"
                [style.border-radius]="msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px'">
                @if (msg.loading) {
                  <div class="flex gap-1 items-center py-1 px-1">
                    <span class="w-1.5 h-1.5 rounded-full" style="background:#6366f1;animation:bounce 1.2s ease-in-out 0s infinite;"></span>
                    <span class="w-1.5 h-1.5 rounded-full" style="background:#6366f1;animation:bounce 1.2s ease-in-out 0.2s infinite;"></span>
                    <span class="w-1.5 h-1.5 rounded-full" style="background:#6366f1;animation:bounce 1.2s ease-in-out 0.4s infinite;"></span>
                  </div>
                } @else if (msg.html) {
                  <div class="ai-md text-xs leading-relaxed" [innerHTML]="msg.html"></div>
                  <p class="text-[10px] mt-1 opacity-50">{{ msg.ts | date:'h:mm a' }}</p>
                } @else {
                  <p class="text-xs leading-relaxed whitespace-pre-wrap">{{ msg.content }}</p>
                  <p class="text-[10px] mt-1 opacity-50">{{ msg.ts | date:'h:mm a' }}</p>
                }
              </div>

              <!-- Approval card -->
              @if (msg.pendingApproval && msg.approvalState === 'pending') {
                <div class="mt-2 max-w-[85%] rounded-xl p-3"
                  style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.35);">
                  <p class="text-[11px] font-semibold mb-1" style="color:#f59e0b;">⚠ Action requires your approval</p>
                  <p class="text-xs mb-3" style="color:var(--color-text-secondary);">{{ msg.pendingApproval.description }}</p>
                  <div class="flex gap-2">
                    <button (click)="approveAction(msg)"
                      class="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white"
                      style="background:linear-gradient(135deg,#10b981,#059669);">
                      ✓ Approve
                    </button>
                    <button (click)="rejectAction(msg)"
                      class="flex-1 py-1.5 rounded-lg text-xs font-semibold"
                      style="background:var(--color-bg);border:1px solid var(--color-border);color:var(--color-text-secondary);">
                      ✗ Cancel
                    </button>
                  </div>
                </div>
              }
              @if (msg.approvalState === 'approved') {
                <div class="mt-1 text-[10px]" style="color:#10b981;">✓ Action approved and executed</div>
              }
              @if (msg.approvalState === 'rejected') {
                <div class="mt-1 text-[10px]" style="color:var(--color-text-muted);">✗ Action cancelled</div>
              }
            </div>
          }
        </div>

        <!-- Input -->
        <div class="px-3 pb-3 flex-shrink-0" style="border-top:1px solid var(--color-border);">
          <div class="flex items-center gap-2 mt-3 rounded-xl px-3 py-2"
            style="background:var(--color-bg);border:1.5px solid rgba(255,80,80,0.18);transition:border-color 0.2s ease;">
            <input
              type="text"
              class="flex-1 bg-transparent outline-none text-xs font-medium"
              style="color:var(--color-text-primary);"
              placeholder="Ask about your finances…"
              [(ngModel)]="inputText"
              (keydown.enter)="sendMessage()"
              [disabled]="isThinking()"
            />
            <button
              class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all"
              style="background:linear-gradient(135deg,#6366f1,#8b5cf6);"
              [disabled]="!inputText.trim() || isThinking()"
              [style.opacity]="!inputText.trim() || isThinking() ? '0.4' : '1'"
              (click)="sendMessage()">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    }

    <style>
      @keyframes bounce {
        0%, 100% { transform: translateY(0); opacity: 0.6; }
        50% { transform: translateY(-4px); opacity: 1; }
      }
      .ai-md p { margin-bottom: 0.5em; }
      .ai-md ul { list-style: disc; padding-left: 1.25em; margin-bottom: 0.5em; }
      .ai-md li { margin-bottom: 0.2em; }
      .ai-md strong { font-weight: 700; }
      .ai-md a { color: #818cf8; text-decoration: underline; }
      .ai-md code { background: rgba(99,102,241,0.15); padding: 0 3px; border-radius: 3px; font-size: 0.85em; }
      .ai-md h3 { font-weight: 700; margin-bottom: 0.4em; font-size: 1em; }
    </style>
  `,
})
export class AiChatComponent implements AfterViewChecked {
  private readonly chatApi  = inject(AiChatApiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router   = inject(Router);
  readonly panelSvc = inject(AiChatPanelService);

  @ViewChild('messagesEl') messagesEl?: ElementRef<HTMLDivElement>;

  readonly isOpen     = this.panelSvc.isOpen;
  readonly messages   = signal<ChatMessage[]>([]);
  readonly isThinking = signal(false);
  readonly unread     = signal(0);
  readonly QUICK_PROMPTS = QUICK_PROMPTS;
  inputText = '';

  readonly isMobile = computed(() => window.innerWidth < 640);

  private shouldScroll = false;

  ngAfterViewChecked(): void {
    if (this.shouldScroll && this.messagesEl) {
      const el = this.messagesEl.nativeElement;
      el.scrollTop = el.scrollHeight;
      this.shouldScroll = false;
    }
  }

  open(): void {
    this.panelSvc.open();
    this.unread.set(0);
    this.shouldScroll = true;
  }

  close(): void { this.panelSvc.close(); }

  clearChat(): void { this.messages.set([]); }

  goToFullPage(): void {
    this.close();
    void this.router.navigate(['/ai-copilot']);
  }

  sendMessage(text?: string): void {
    const content = (text ?? this.inputText).trim();
    if (!content || this.isThinking()) return;
    this.inputText = '';

    this.addMessage({ role: 'user', content });

    const loadingId = 'loading_' + Date.now();
    this.isThinking.set(true);
    this.addMessage({ role: 'assistant', content: '', loading: true, id: loadingId });

    const history = this.buildHistory();

    this.chatApi.chat(content, history).subscribe({
      next: (res) => {
        const html = this.sanitizer.sanitize(SecurityContext.HTML, this.markdownToHtml(res.reply)) ?? res.reply;
        this.messages.update(msgs => msgs.map(m =>
          m.id === loadingId
            ? { ...m, content: res.reply, html, loading: false, ts: new Date(), pendingApproval: res.pendingApproval, approvalState: res.pendingApproval ? 'pending' : undefined }
            : m
        ));
        this.isThinking.set(false);
        this.shouldScroll = true;
        if (!this.isOpen()) this.unread.update(n => n + 1);
      },
      error: () => {
        this.messages.update(msgs => msgs.map(m =>
          m.id === loadingId
            ? { ...m, content: "I couldn't reach the server right now. Please check your API key and try again.", loading: false, ts: new Date() }
            : m
        ));
        this.isThinking.set(false);
      },
    });
  }

  approveAction(msg: ChatMessage): void {
    if (!msg.pendingApproval || this.isThinking()) return;

    // Mark as approved in the UI immediately
    this.messages.update(msgs => msgs.map(m => m.id === msg.id ? { ...m, approvalState: 'approved' as const } : m));

    const history = this.buildHistory();
    const loadingId = 'approval_' + Date.now();
    this.isThinking.set(true);
    this.addMessage({ role: 'assistant', content: '', loading: true, id: loadingId });

    this.chatApi.approveMutation(msg.pendingApproval, history).subscribe({
      next: (res) => {
        const html = this.sanitizer.sanitize(SecurityContext.HTML, this.markdownToHtml(res.reply)) ?? res.reply;
        this.messages.update(msgs => msgs.map(m =>
          m.id === loadingId ? { ...m, content: res.reply, html, loading: false, ts: new Date() } : m
        ));
        this.isThinking.set(false);
        this.shouldScroll = true;
      },
      error: () => {
        this.messages.update(msgs => msgs.filter(m => m.id !== loadingId));
        this.isThinking.set(false);
      },
    });
  }

  rejectAction(msg: ChatMessage): void {
    this.messages.update(msgs => msgs.map(m => m.id === msg.id ? { ...m, approvalState: 'rejected' as const } : m));
    this.addMessage({ role: 'assistant', content: 'No problem — action cancelled. Let me know if you need anything else.' });
  }

  private addMessage(partial: Partial<ChatMessage> & { role: 'user' | 'assistant'; content: string }): void {
    const msg: ChatMessage = {
      id: partial.id ?? 'msg_' + Date.now() + '_' + Math.random(),
      role: partial.role,
      content: partial.content,
      html: partial.html,
      ts: partial.ts ?? new Date(),
      loading: partial.loading,
      pendingApproval: partial.pendingApproval,
      approvalState: partial.approvalState,
    };
    this.messages.update(msgs => [...msgs, msg]);
    this.shouldScroll = true;
  }

  private buildHistory(): ChatHistoryEntry[] {
    return this.messages()
      .filter(m => !m.loading)
      .map(m => ({ role: m.role, content: m.content }));
  }

  private markdownToHtml(md: string): string {
    return md
      // Headings
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h3>$1</h3>')
      // Bold
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      // Inline code
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      // Links
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" onclick="event.preventDefault();window.angularRouter&&window.angularRouter.navigateByUrl(\'$2\')">$1</a>')
      // Unordered list items
      .replace(/^[•\-\*] (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
      // Numbered list
      .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
      // Paragraphs (double newline)
      .replace(/\n\n/g, '</p><p>')
      // Single newlines
      .replace(/\n/g, '<br>')
      // Wrap in paragraph
      .replace(/^(.+)$/, '<p>$1</p>');
  }
}
