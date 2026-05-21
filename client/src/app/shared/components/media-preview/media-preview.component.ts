import {
  Component, input, output, signal, computed, HostListener, ElementRef, ViewChild,
  OnInit, OnDestroy, AfterViewInit, inject,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export type MediaType = 'image' | 'pdf' | 'audio' | 'video' | 'document' | 'unknown';

export interface MediaFile {
  url: string;
  name: string;
  mimeType: string;
  size?: number;
}

function detectType(mimeType: string): MediaType {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('text/') || mimeType.includes('document') || mimeType.includes('sheet')) return 'document';
  return 'unknown';
}

@Component({
  selector: 'app-media-preview',
  standalone: true,
  imports: [],
  template: `
    @if (file()) {
      <!-- ── Backdrop ── -->
      <div class="mp-backdrop" (click)="close()"></div>

      <!-- ── Modal Shell ── -->
      <div class="mp-shell animate-fade-in-up" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="mp-header">
          <div class="mp-header__info">
            <span class="mp-header__icon">{{ fileIcon() }}</span>
            <div>
              <div class="mp-header__name">{{ file()!.name }}</div>
              @if (file()!.size) {
                <div class="mp-header__size">{{ formatSize(file()!.size!) }}</div>
              }
            </div>
          </div>
          <div class="mp-header__actions">
            <a [href]="file()!.url" download class="mp-btn mp-btn--icon" title="Download">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </a>
            <button class="mp-btn mp-btn--icon mp-btn--close" (click)="close()" title="Close (ESC)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- ── Content Area ── -->
        <div class="mp-content">

          <!-- ═══ IMAGE VIEWER ═══ -->
          @if (mediaType() === 'image') {
            <div class="mp-image-wrap"
              [style.cursor]="imgZoom() > 1 ? 'grab' : 'zoom-in'"
              (wheel)="onImageWheel($event)"
              (mousedown)="onImageDragStart($event)"
              (dblclick)="toggleImageZoom()">
              <img #imgEl
                [src]="file()!.url"
                [alt]="file()!.name"
                class="mp-image"
                [style.transform]="imgTransform()"
                [style.transition]="isDragging() ? 'none' : 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)'"
                (load)="onImageLoad()"
              />
            </div>
            <!-- Image controls -->
            <div class="mp-image-controls">
              <button class="mp-btn mp-btn--sm" (click)="zoomOut()" [disabled]="imgZoom() <= 0.3" title="Zoom out">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>
                </svg>
              </button>
              <span class="mp-zoom-label">{{ Math.round(imgZoom() * 100) }}%</span>
              <button class="mp-btn mp-btn--sm" (click)="zoomIn()" [disabled]="imgZoom() >= 4" title="Zoom in">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
                </svg>
              </button>
              <button class="mp-btn mp-btn--sm" (click)="resetZoom()" title="Reset">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
                </svg>
              </button>
              <div class="mp-divider-v"></div>
              <button class="mp-btn mp-btn--sm" (click)="toggleFullscreen()" title="Fullscreen">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>
                </svg>
              </button>
            </div>
          }

          <!-- ═══ PDF VIEWER ═══ -->
          @if (mediaType() === 'pdf') {
            <div class="mp-pdf-wrap">
              <iframe
                [src]="pdfSrc()"
                class="mp-pdf-iframe"
                title="PDF Preview"
                frameborder="0"
              ></iframe>
            </div>
          }

          <!-- ═══ AUDIO PLAYER ═══ -->
          @if (mediaType() === 'audio') {
            <div class="mp-audio-wrap">
              <div class="mp-audio-art">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.4;">
                  <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                </svg>
              </div>

              <!-- Waveform -->
              <div class="mp-waveform" #waveformEl>
                @for (bar of waveBars; track $index) {
                  <div class="mp-wave-bar"
                    [class.mp-wave-bar--active]="audioProgress() > $index / waveBars.length"
                    [style.height]="bar + 'px'"
                    (click)="seekAudio($index / waveBars.length)">
                  </div>
                }
              </div>

              <!-- Time display -->
              <div class="mp-audio-time">
                <span>{{ formatTime(audioCurrentTime()) }}</span>
                <div class="mp-audio-progress-track" (click)="seekFromTrack($event)">
                  <div class="mp-audio-progress-fill" [style.width]="audioProgress() * 100 + '%'"></div>
                </div>
                <span>{{ formatTime(audioDuration()) }}</span>
              </div>

              <!-- Controls -->
              <div class="mp-audio-controls">
                <button class="mp-btn mp-btn--icon" (click)="skipAudio(-10)" title="Back 10s">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.51"/>
                    <text x="9" y="13" font-size="4" fill="currentColor" stroke="none" text-anchor="middle">10</text>
                  </svg>
                </button>
                <button class="mp-btn mp-btn--play" (click)="toggleAudio()">
                  @if (isAudioPlaying()) {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
                    </svg>
                  } @else {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                  }
                </button>
                <button class="mp-btn mp-btn--icon" (click)="skipAudio(10)" title="Forward 10s">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-.49-3.51"/>
                  </svg>
                </button>
              </div>

              <!-- Speed selector -->
              <div class="mp-speed-wrap">
                <span class="mp-speed-label">Speed</span>
                @for (s of [0.5, 0.75, 1, 1.25, 1.5, 2]; track s) {
                  <button class="mp-speed-btn" [class.mp-speed-btn--active]="audioSpeed() === s"
                    (click)="setSpeed(s)">{{ s }}×</button>
                }
              </div>

              <!-- Hidden audio element -->
              <audio #audioEl [src]="file()!.url"
                (timeupdate)="onAudioTimeUpdate()"
                (durationchange)="onAudioDurationChange()"
                (ended)="isAudioPlaying.set(false)">
              </audio>
            </div>
          }

          <!-- ═══ VIDEO PLAYER ═══ -->
          @if (mediaType() === 'video') {
            <div class="mp-video-wrap" (mousemove)="showVideoControls()" (mouseleave)="hideVideoControlsDelayed()">
              <video #videoEl
                class="mp-video"
                [src]="file()!.url"
                (timeupdate)="onVideoTimeUpdate()"
                (durationchange)="onVideoDurationChange()"
                (ended)="isVideoPlaying.set(false)"
                (click)="toggleVideo()"
                playsinline
              ></video>

              <!-- Video overlay controls -->
              <div class="mp-video-controls" [class.mp-video-controls--visible]="videoControlsVisible() || !isVideoPlaying()">
                <!-- Progress bar -->
                <div class="mp-video-progress" (click)="seekVideoFromTrack($event)">
                  <div class="mp-video-progress__fill" [style.width]="videoProgress() * 100 + '%'"></div>
                  <div class="mp-video-progress__thumb" [style.left]="videoProgress() * 100 + '%'"></div>
                </div>

                <div class="mp-video-bottom">
                  <div class="flex items-center gap-3">
                    <button class="mp-btn mp-btn--video-ctrl" (click)="toggleVideo()">
                      @if (isVideoPlaying()) {
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                          <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
                        </svg>
                      } @else {
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
                          <polygon points="5 3 19 12 5 21 5 3"/>
                        </svg>
                      }
                    </button>
                    <span class="mp-video-time-label">{{ formatTime(videoCurrentTime()) }} / {{ formatTime(videoDuration()) }}</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <button class="mp-btn mp-btn--video-ctrl" (click)="toggleVideoMute()">
                      @if (videoMuted()) {
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
                        </svg>
                      } @else {
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
                        </svg>
                      }
                    </button>
                    <button class="mp-btn mp-btn--video-ctrl" (click)="toggleVideoFullscreen()" title="Fullscreen">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- ═══ UNKNOWN / DOCUMENT ═══ -->
          @if (mediaType() === 'unknown' || mediaType() === 'document') {
            <div class="mp-generic-wrap">
              <div class="mp-generic-icon">{{ fileIcon() }}</div>
              <div class="mp-generic-name">{{ file()!.name }}</div>
              <p class="mp-generic-hint">Preview not available for this file type.</p>
              <a [href]="file()!.url" download class="mp-btn mp-btn--primary mt-4">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Download File
              </a>
            </div>
          }

        </div>
      </div>
    }

    <style>
      /* ── Backdrop ── */
      .mp-backdrop {
        position: fixed; inset: 0; z-index: 8000;
        background: rgba(0,0,0,0.82);
        backdrop-filter: blur(8px);
      }

      /* ── Shell ── */
      .mp-shell {
        position: fixed; z-index: 8001;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        width: min(900px, calc(100vw - 32px));
        max-height: calc(100vh - 48px);
        display: flex; flex-direction: column;
        background: var(--color-surface);
        border: 1px solid var(--color-border-strong);
        border-radius: 20px;
        box-shadow: 0 40px 100px rgba(0,0,0,0.5);
        overflow: hidden;
      }

      /* ── Header ── */
      .mp-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 14px 16px;
        border-bottom: 1px solid var(--color-border);
        flex-shrink: 0;
      }
      .mp-header__info { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .mp-header__icon { font-size: 1.5rem; flex-shrink: 0; }
      .mp-header__name {
        font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 300px;
      }
      .mp-header__size { font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 1px; }
      .mp-header__actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

      /* ── Content ── */
      .mp-content { flex: 1; overflow: hidden; display: flex; flex-direction: column; min-height: 0; }

      /* ── Buttons ── */
      .mp-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        background: var(--color-bg-secondary); border: 1px solid var(--color-border);
        border-radius: 8px; padding: 7px 10px; cursor: pointer;
        color: var(--color-text-secondary); font-size: 0.8125rem; font-weight: 500;
        transition: all 0.15s; text-decoration: none;
      }
      .mp-btn:hover { background: var(--color-bg); color: var(--color-text-primary); border-color: var(--color-border-strong); }
      .mp-btn--icon { padding: 7px; border-radius: 8px; }
      .mp-btn--close:hover { background: rgba(239,68,68,0.1); color: #ef4444; border-color: rgba(239,68,68,0.2); }
      .mp-btn--sm { padding: 5px 8px; font-size: 0.75rem; border-radius: 7px; }
      .mp-btn--primary {
        background: #FF5C5C; color: #fff; border-color: transparent;
        box-shadow: 0 4px 12px rgba(255,92,92,0.3);
      }
      .mp-btn--primary:hover { background: #FF3B30; }
      .mp-btn:disabled { opacity: 0.4; cursor: not-allowed; pointer-events: none; }

      /* ═══ IMAGE VIEWER ═══ */
      .mp-image-wrap {
        flex: 1; overflow: hidden; display: flex; align-items: center; justify-content: center;
        background: var(--color-bg); user-select: none; min-height: 0;
      }
      .mp-image {
        max-width: 100%; max-height: 100%; object-fit: contain;
        transform-origin: center;
        will-change: transform;
      }
      .mp-image-controls {
        display: flex; align-items: center; gap: 6px;
        padding: 10px 16px; border-top: 1px solid var(--color-border);
        background: var(--color-surface); flex-shrink: 0;
      }
      .mp-zoom-label {
        font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary);
        min-width: 40px; text-align: center;
        font-family: 'JetBrains Mono', monospace;
      }
      .mp-divider-v { width: 1px; height: 20px; background: var(--color-border); margin: 0 4px; }

      /* ═══ PDF VIEWER ═══ */
      .mp-pdf-wrap { flex: 1; min-height: 0; display: flex; }
      .mp-pdf-iframe { flex: 1; width: 100%; border: none; background: var(--color-bg); }

      /* ═══ AUDIO PLAYER ═══ */
      .mp-audio-wrap {
        flex: 1; display: flex; flex-direction: column; align-items: center;
        justify-content: center; gap: 24px; padding: 32px 24px;
        background: var(--color-bg);
      }
      .mp-audio-art {
        width: 120px; height: 120px; border-radius: 50%;
        background: linear-gradient(135deg, #FF5C5C22, #8b5cf622);
        border: 1px solid var(--color-border);
        display: flex; align-items: center; justify-content: center;
      }

      /* Waveform */
      .mp-waveform {
        display: flex; align-items: center; gap: 2px;
        height: 64px; cursor: pointer;
      }
      .mp-wave-bar {
        width: 3px; border-radius: 2px; flex-shrink: 0;
        background: var(--color-border-strong);
        transition: background 0.1s, height 0.15s;
        min-height: 4px;
      }
      .mp-wave-bar--active { background: #FF5C5C; }

      .mp-audio-time {
        display: flex; align-items: center; gap: 10px; width: 100%; max-width: 400px;
        font-size: 0.75rem; font-family: 'JetBrains Mono', monospace;
        color: var(--color-text-muted);
      }
      .mp-audio-progress-track {
        flex: 1; height: 4px; border-radius: 2px;
        background: var(--color-border-strong); cursor: pointer; position: relative;
      }
      .mp-audio-progress-fill {
        height: 100%; border-radius: 2px; background: #FF5C5C; transition: width 0.1s linear;
      }

      .mp-audio-controls { display: flex; align-items: center; gap: 12px; }
      .mp-btn--play {
        width: 52px; height: 52px; border-radius: 50%;
        background: #FF5C5C; color: #fff; border-color: transparent;
        box-shadow: 0 6px 20px rgba(255,92,92,0.4);
        font-size: 1rem;
      }
      .mp-btn--play:hover { background: #FF3B30; transform: scale(1.06); }

      .mp-speed-wrap {
        display: flex; align-items: center; gap: 4px;
        font-size: 0.75rem; color: var(--color-text-muted);
      }
      .mp-speed-label { font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; margin-right: 4px; }
      .mp-speed-btn {
        background: var(--color-bg-secondary); border: 1px solid var(--color-border);
        border-radius: 6px; padding: 3px 8px; cursor: pointer; font-size: 0.75rem;
        color: var(--color-text-secondary); transition: all 0.15s;
      }
      .mp-speed-btn:hover { border-color: var(--color-border-strong); }
      .mp-speed-btn--active { background: rgba(255,92,92,0.1); color: #FF5C5C; border-color: rgba(255,92,92,0.3); font-weight: 700; }

      /* ═══ VIDEO PLAYER ═══ */
      .mp-video-wrap { flex: 1; position: relative; background: #000; display: flex; align-items: center; justify-content: center; min-height: 0; }
      .mp-video { max-width: 100%; max-height: 100%; outline: none; }

      .mp-video-controls {
        position: absolute; bottom: 0; left: 0; right: 0;
        padding: 12px 16px 14px;
        background: linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 100%);
        opacity: 0; transition: opacity 0.25s;
      }
      .mp-video-controls--visible { opacity: 1; }

      .mp-video-progress {
        width: 100%; height: 4px; border-radius: 2px;
        background: rgba(255,255,255,0.25); cursor: pointer; position: relative; margin-bottom: 10px;
      }
      .mp-video-progress__fill { height: 100%; border-radius: 2px; background: #FF5C5C; pointer-events: none; }
      .mp-video-progress__thumb {
        position: absolute; top: 50%; transform: translate(-50%,-50%);
        width: 12px; height: 12px; border-radius: 50%; background: #fff;
        box-shadow: 0 1px 4px rgba(0,0,0,0.4); pointer-events: none;
      }
      .mp-video-bottom { display: flex; align-items: center; justify-content: space-between; }
      .mp-btn--video-ctrl {
        background: none; border: none; padding: 5px; border-radius: 6px; cursor: pointer;
        color: #fff; display: flex; align-items: center; justify-content: center;
        transition: background 0.15s;
      }
      .mp-btn--video-ctrl:hover { background: rgba(255,255,255,0.15); }
      .mp-video-time-label { font-size: 0.75rem; color: rgba(255,255,255,0.85); font-family: 'JetBrains Mono', monospace; }

      /* ═══ GENERIC ═══ */
      .mp-generic-wrap {
        flex: 1; display: flex; flex-direction: column; align-items: center;
        justify-content: center; gap: 12px; padding: 48px 24px;
      }
      .mp-generic-icon { font-size: 4rem; }
      .mp-generic-name { font-size: 1rem; font-weight: 600; color: var(--color-text-primary); text-align: center; }
      .mp-generic-hint { font-size: 0.875rem; color: var(--color-text-muted); text-align: center; }
    </style>
  `,
})
export class MediaPreviewComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);

  readonly file = input<MediaFile | null>(null);
  readonly closed = output<void>();

  @ViewChild('imgEl') imgElRef?: ElementRef<HTMLImageElement>;
  @ViewChild('audioEl') audioElRef?: ElementRef<HTMLAudioElement>;
  @ViewChild('videoEl') videoElRef?: ElementRef<HTMLVideoElement>;

  protected readonly Math = Math;

  readonly mediaType = computed<MediaType>(() => {
    const f = this.file();
    return f ? detectType(f.mimeType) : 'unknown';
  });

  readonly fileIcon = computed(() => {
    switch (this.mediaType()) {
      case 'image': return '🖼️';
      case 'pdf':   return '📄';
      case 'audio': return '🎵';
      case 'video': return '🎬';
      default:      return '📎';
    }
  });

  readonly pdfSrc = computed<SafeResourceUrl>(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(this.file()?.url ?? '')
  );

  // ── Image state ──────────────────────────────────────────────
  readonly imgZoom = signal(1);
  readonly imgPanX = signal(0);
  readonly imgPanY = signal(0);
  readonly isDragging = signal(false);
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPanX = 0;
  private dragStartPanY = 0;

  readonly imgTransform = computed(() =>
    `scale(${this.imgZoom()}) translate(${this.imgPanX()}px, ${this.imgPanY()}px)`
  );

  onImageLoad(): void {}

  onImageWheel(e: WheelEvent): void {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    this.imgZoom.update(z => Math.max(0.3, Math.min(4, z + delta)));
    if (this.imgZoom() === 1) { this.imgPanX.set(0); this.imgPanY.set(0); }
  }

  onImageDragStart(e: MouseEvent): void {
    if (this.imgZoom() <= 1) return;
    this.isDragging.set(true);
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragStartPanX = this.imgPanX();
    this.dragStartPanY = this.imgPanY();
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(e: MouseEvent): void {
    if (!this.isDragging()) return;
    this.imgPanX.set(this.dragStartPanX + (e.clientX - this.dragStartX) / this.imgZoom());
    this.imgPanY.set(this.dragStartPanY + (e.clientY - this.dragStartY) / this.imgZoom());
  }

  @HostListener('document:mouseup')
  onMouseUp(): void { this.isDragging.set(false); }

  toggleImageZoom(): void {
    if (this.imgZoom() > 1) { this.resetZoom(); } else { this.imgZoom.set(2); }
  }

  zoomIn(): void  { this.imgZoom.update(z => Math.min(4, Math.round((z + 0.25) * 4) / 4)); }
  zoomOut(): void { this.imgZoom.update(z => Math.max(0.3, Math.round((z - 0.25) * 4) / 4)); if (this.imgZoom() <= 1) this.resetPan(); }
  resetZoom(): void { this.imgZoom.set(1); this.resetPan(); }
  private resetPan(): void { this.imgPanX.set(0); this.imgPanY.set(0); }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.querySelector('.mp-shell')?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }

  // ── Audio state ──────────────────────────────────────────────
  readonly isAudioPlaying = signal(false);
  readonly audioCurrentTime = signal(0);
  readonly audioDuration = signal(0);
  readonly audioSpeed = signal(1);
  readonly audioProgress = computed(() =>
    this.audioDuration() > 0 ? this.audioCurrentTime() / this.audioDuration() : 0
  );

  readonly waveBars: number[] = Array.from({ length: 60 }, () =>
    Math.max(6, Math.floor(Math.random() * 48) + 8)
  );

  toggleAudio(): void {
    const el = this.audioElRef?.nativeElement;
    if (!el) return;
    if (this.isAudioPlaying()) { el.pause(); this.isAudioPlaying.set(false); }
    else { void el.play(); this.isAudioPlaying.set(true); }
  }

  onAudioTimeUpdate(): void {
    const el = this.audioElRef?.nativeElement;
    if (el) this.audioCurrentTime.set(el.currentTime);
  }

  onAudioDurationChange(): void {
    const el = this.audioElRef?.nativeElement;
    if (el) this.audioDuration.set(el.duration);
  }

  skipAudio(secs: number): void {
    const el = this.audioElRef?.nativeElement;
    if (el) el.currentTime = Math.max(0, Math.min(el.duration, el.currentTime + secs));
  }

  seekAudio(ratio: number): void {
    const el = this.audioElRef?.nativeElement;
    if (el) el.currentTime = ratio * el.duration;
  }

  seekFromTrack(e: MouseEvent): void {
    const target = e.currentTarget as HTMLElement;
    const ratio = e.offsetX / target.clientWidth;
    this.seekAudio(ratio);
  }

  setSpeed(s: number): void {
    this.audioSpeed.set(s);
    const el = this.audioElRef?.nativeElement;
    if (el) el.playbackRate = s;
  }

  // ── Video state ──────────────────────────────────────────────
  readonly isVideoPlaying = signal(false);
  readonly videoCurrentTime = signal(0);
  readonly videoDuration = signal(0);
  readonly videoMuted = signal(false);
  readonly videoControlsVisible = signal(true);
  private videoHideTimer?: ReturnType<typeof setTimeout>;

  readonly videoProgress = computed(() =>
    this.videoDuration() > 0 ? this.videoCurrentTime() / this.videoDuration() : 0
  );

  toggleVideo(): void {
    const el = this.videoElRef?.nativeElement;
    if (!el) return;
    if (this.isVideoPlaying()) { el.pause(); this.isVideoPlaying.set(false); }
    else { void el.play(); this.isVideoPlaying.set(true); }
  }

  onVideoTimeUpdate(): void {
    const el = this.videoElRef?.nativeElement;
    if (el) this.videoCurrentTime.set(el.currentTime);
  }

  onVideoDurationChange(): void {
    const el = this.videoElRef?.nativeElement;
    if (el) this.videoDuration.set(el.duration);
  }

  toggleVideoMute(): void {
    const el = this.videoElRef?.nativeElement;
    if (!el) return;
    el.muted = !el.muted;
    this.videoMuted.set(el.muted);
  }

  showVideoControls(): void {
    this.videoControlsVisible.set(true);
    clearTimeout(this.videoHideTimer);
    this.videoHideTimer = setTimeout(() => {
      if (this.isVideoPlaying()) this.videoControlsVisible.set(false);
    }, 2500);
  }

  hideVideoControlsDelayed(): void {
    this.videoHideTimer = setTimeout(() => {
      if (this.isVideoPlaying()) this.videoControlsVisible.set(false);
    }, 1000);
  }

  seekVideoFromTrack(e: MouseEvent): void {
    const target = e.currentTarget as HTMLElement;
    const ratio = e.offsetX / target.clientWidth;
    const el = this.videoElRef?.nativeElement;
    if (el) el.currentTime = ratio * el.duration;
  }

  toggleVideoFullscreen(): void {
    const wrap = document.querySelector('.mp-video-wrap') as HTMLElement | null;
    if (!wrap) return;
    if (!document.fullscreenElement) void wrap.requestFullscreen();
    else void document.exitFullscreen();
  }

  // ── Shared ───────────────────────────────────────────────────
  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  formatTime(sec: number): string {
    if (!isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  close(): void {
    const audio = this.audioElRef?.nativeElement;
    if (audio) { audio.pause(); }
    const video = this.videoElRef?.nativeElement;
    if (video) { video.pause(); }
    this.closed.emit();
  }

  ngOnInit(): void {}
  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    clearTimeout(this.videoHideTimer);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (!this.file()) return;
    if (e.key === 'Escape') this.close();
    if (e.key === '+' || e.key === '=') this.zoomIn();
    if (e.key === '-') this.zoomOut();
    if (e.key === ' ' && this.mediaType() === 'audio') { e.preventDefault(); this.toggleAudio(); }
    if (e.key === ' ' && this.mediaType() === 'video') { e.preventDefault(); this.toggleVideo(); }
  }
}
