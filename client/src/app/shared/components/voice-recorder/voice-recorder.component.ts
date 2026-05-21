import {
  Component, output, signal, computed, OnDestroy, ViewChild, ElementRef, NgZone, inject,
} from '@angular/core';

type RecorderState = 'idle' | 'recording' | 'paused' | 'done';

@Component({
  selector: 'app-voice-recorder',
  standalone: true,
  imports: [],
  template: `
    <div class="vr-wrap">

      <!-- ── Waveform canvas ── -->
      <div class="vr-waveform-area">
        <canvas #waveCanvas class="vr-canvas"></canvas>

        @if (state() === 'idle') {
          <div class="vr-idle-hint">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:.35;">
              <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
            </svg>
            <span>Tap record to start</span>
          </div>
        }
      </div>

      <!-- ── Timer ── -->
      <div class="vr-timer" [class.vr-timer--recording]="state() === 'recording'">
        {{ timerLabel() }}
      </div>

      <!-- ── Controls ── -->
      <div class="vr-controls">

        @if (state() === 'idle' || state() === 'paused') {
          <!-- Record / Resume -->
          <button class="vr-btn vr-btn--record" (click)="start()" [title]="state() === 'paused' ? 'Resume' : 'Record'">
            <span class="vr-btn__dot"></span>
          </button>
        }

        @if (state() === 'recording') {
          <!-- Pause -->
          <button class="vr-btn vr-btn--pause" (click)="pause()" title="Pause">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
            </svg>
          </button>
        }

        @if (state() === 'recording' || state() === 'paused') {
          <!-- Stop -->
          <button class="vr-btn vr-btn--stop" (click)="stop()" title="Stop">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="4" y="4" width="16" height="16" rx="2"/>
            </svg>
          </button>
        }

        @if (state() === 'done' && audioUrl()) {
          <!-- Playback -->
          <button class="vr-btn vr-btn--play" (click)="togglePlay()" [title]="isPlaying() ? 'Pause' : 'Play'">
            @if (isPlaying()) {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
              </svg>
            } @else {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            }
          </button>

          <!-- Speed -->
          @for (s of [0.75, 1, 1.5, 2]; track s) {
            <button class="vr-speed-btn" [class.vr-speed-btn--active]="playbackSpeed() === s"
              (click)="setSpeed(s)">{{ s }}×</button>
          }

          <!-- Download -->
          <a [href]="audioUrl()!" [download]="fileName()" class="vr-btn vr-btn--dl" title="Download">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </a>

          <!-- Discard / Re-record -->
          <button class="vr-btn vr-btn--discard" (click)="discard()" title="Discard and re-record">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.51"/>
            </svg>
          </button>

          <!-- Use this recording -->
          <button class="vr-btn vr-btn--use" (click)="useRecording()" title="Use recording">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            Attach
          </button>
        }
      </div>

      <!-- ── Playback progress (done state) ── -->
      @if (state() === 'done' && audioUrl()) {
        <div class="vr-progress-row">
          <span class="vr-time">{{ formatTime(playbackTime()) }}</span>
          <div class="vr-progress" (click)="seekFromBar($event)">
            <div class="vr-progress__fill" [style.width]="playbackProgress() * 100 + '%'"></div>
          </div>
          <span class="vr-time">{{ formatTime(recordedDuration()) }}</span>
        </div>
        <audio #playbackAudio [src]="audioUrl()!"
          (timeupdate)="onPlaybackTime()"
          (ended)="isPlaying.set(false)">
        </audio>
      }

    </div>

    <style>
      .vr-wrap {
        display: flex; flex-direction: column; gap: 12px;
        padding: 16px; border-radius: 14px;
        background: var(--color-bg-secondary);
        border: 1px solid var(--color-border);
      }

      /* ── Waveform ── */
      .vr-waveform-area {
        position: relative; height: 72px; border-radius: 10px;
        background: var(--color-bg); overflow: hidden;
        border: 1px solid var(--color-border);
      }
      .vr-canvas { width: 100%; height: 100%; display: block; }
      .vr-idle-hint {
        position: absolute; inset: 0;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
        color: var(--color-text-muted); font-size: 0.8125rem; font-weight: 500;
        pointer-events: none;
      }

      /* ── Timer ── */
      .vr-timer {
        text-align: center; font-family: 'JetBrains Mono', monospace;
        font-size: 1.25rem; font-weight: 700; color: var(--color-text-muted);
        letter-spacing: 0.04em; transition: color 0.3s;
      }
      .vr-timer--recording { color: #FF5C5C; }

      /* ── Controls ── */
      .vr-controls {
        display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap;
      }

      .vr-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        border-radius: 50%; width: 44px; height: 44px; border: none; cursor: pointer;
        transition: all 0.18s; font-size: 0.8125rem; font-weight: 600;
      }
      .vr-btn--record {
        background: #FF5C5C; box-shadow: 0 4px 16px rgba(255,92,92,0.4);
        width: 56px; height: 56px;
      }
      .vr-btn--record:hover { background: #FF3B30; transform: scale(1.06); }
      .vr-btn__dot {
        width: 18px; height: 18px; border-radius: 50%; background: #fff;
        box-shadow: 0 0 0 3px rgba(255,255,255,0.3);
      }
      .vr-btn--record:hover .vr-btn__dot { border-radius: 4px; }

      .vr-btn--pause {
        background: rgba(245,158,11,0.15); color: #f59e0b;
        border: 1px solid rgba(245,158,11,0.3);
      }
      .vr-btn--pause:hover { background: rgba(245,158,11,0.25); }

      .vr-btn--stop {
        background: rgba(239,68,68,0.12); color: #ef4444;
        border: 1px solid rgba(239,68,68,0.25);
      }
      .vr-btn--stop:hover { background: rgba(239,68,68,0.2); }

      .vr-btn--play {
        background: rgba(99,102,241,0.12); color: #6366f1;
        border: 1px solid rgba(99,102,241,0.25);
      }
      .vr-btn--play:hover { background: rgba(99,102,241,0.22); }

      .vr-btn--dl {
        background: rgba(16,185,129,0.1); color: #10b981;
        border: 1px solid rgba(16,185,129,0.2); text-decoration: none;
        border-radius: 10px; padding: 0 10px; height: 36px; width: auto;
      }
      .vr-btn--dl:hover { background: rgba(16,185,129,0.2); }

      .vr-btn--discard {
        background: var(--color-bg); color: var(--color-text-muted);
        border: 1px solid var(--color-border);
        border-radius: 10px; width: auto; padding: 0 10px; height: 36px;
      }
      .vr-btn--discard:hover { color: #ef4444; border-color: rgba(239,68,68,0.3); }

      .vr-btn--use {
        background: #FF5C5C; color: #fff; border: none;
        border-radius: 10px; width: auto; padding: 0 14px; height: 36px;
        box-shadow: 0 4px 12px rgba(255,92,92,0.3);
      }
      .vr-btn--use:hover { background: #FF3B30; transform: translateY(-1px); }

      /* Speed buttons */
      .vr-speed-btn {
        background: var(--color-bg); border: 1px solid var(--color-border);
        border-radius: 6px; padding: 4px 8px; cursor: pointer;
        font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted);
        transition: all 0.12s;
      }
      .vr-speed-btn:hover { border-color: var(--color-border-strong); }
      .vr-speed-btn--active { background: rgba(255,92,92,0.1); color: #FF5C5C; border-color: rgba(255,92,92,0.3); }

      /* ── Progress row ── */
      .vr-progress-row {
        display: flex; align-items: center; gap: 8px;
      }
      .vr-time { font-size: 0.6875rem; font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted); flex-shrink: 0; }
      .vr-progress {
        flex: 1; height: 4px; border-radius: 2px;
        background: var(--color-border-strong); cursor: pointer; position: relative;
      }
      .vr-progress__fill { height: 100%; border-radius: 2px; background: #FF5C5C; transition: width 0.1s linear; }
    </style>
  `,
})
export class VoiceRecorderComponent implements OnDestroy {
  private readonly zone = inject(NgZone);

  readonly recorded = output<File>();

  @ViewChild('waveCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('playbackAudio') playbackRef?: ElementRef<HTMLAudioElement>;

  readonly state = signal<RecorderState>('idle');
  readonly isPlaying = signal(false);
  readonly playbackSpeed = signal(1);
  readonly playbackTime = signal(0);
  readonly recordedDuration = signal(0);
  readonly audioUrl = signal<string | null>(null);
  readonly playbackProgress = computed(() =>
    this.recordedDuration() > 0 ? this.playbackTime() / this.recordedDuration() : 0
  );

  private mediaRecorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private stream?: MediaStream;
  private audioContext?: AudioContext;
  private analyser?: AnalyserNode;
  private animFrameId?: number;
  private startTime = 0;
  private elapsed = 0;
  private timerInterval?: ReturnType<typeof setInterval>;

  readonly timerLabel = signal('0:00');
  private recordedBlob?: Blob;

  readonly fileName = computed(() => `voice-note-${Date.now()}.webm`);

  async start(): Promise<void> {
    if (this.state() === 'paused' && this.mediaRecorder) {
      this.mediaRecorder.resume();
      this.state.set('recording');
      this.startTimer();
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      alert('Microphone access denied. Please allow microphone access to record.');
      return;
    }

    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(this.stream, { mimeType: this.getSupportedMime() });
    this.mediaRecorder.ondataavailable = e => { if (e.data.size > 0) this.chunks.push(e.data); };
    this.mediaRecorder.onstop = () => this.onRecordingStop();
    this.mediaRecorder.start(100);

    this.state.set('recording');
    this.startTimer();
    this.setupWaveform();
  }

  pause(): void {
    this.mediaRecorder?.pause();
    this.state.set('paused');
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animFrameId ?? 0);
  }

  stop(): void {
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animFrameId ?? 0);
    this.mediaRecorder?.stop();
    this.stream?.getTracks().forEach(t => t.stop());
    this.audioContext?.close();
  }

  discard(): void {
    if (this.audioUrl()) URL.revokeObjectURL(this.audioUrl()!);
    this.audioUrl.set(null);
    this.state.set('idle');
    this.timerLabel.set('0:00');
    this.elapsed = 0;
    this.isPlaying.set(false);
    this.playbackTime.set(0);
    this.clearCanvas();
  }

  useRecording(): void {
    if (!this.recordedBlob) return;
    const file = new File([this.recordedBlob], this.fileName(), { type: this.recordedBlob.type });
    this.recorded.emit(file);
  }

  togglePlay(): void {
    const el = this.playbackRef?.nativeElement;
    if (!el) return;
    if (this.isPlaying()) { el.pause(); this.isPlaying.set(false); }
    else { void el.play(); this.isPlaying.set(true); }
  }

  setSpeed(s: number): void {
    this.playbackSpeed.set(s);
    const el = this.playbackRef?.nativeElement;
    if (el) el.playbackRate = s;
  }

  onPlaybackTime(): void {
    const el = this.playbackRef?.nativeElement;
    if (el) this.playbackTime.set(el.currentTime);
  }

  seekFromBar(e: MouseEvent): void {
    const el = this.playbackRef?.nativeElement;
    const bar = e.currentTarget as HTMLElement;
    if (!el || !bar) return;
    el.currentTime = (e.offsetX / bar.clientWidth) * el.duration;
  }

  formatTime(sec: number): string {
    if (!isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  private onRecordingStop(): void {
    const mime = this.getSupportedMime();
    this.recordedBlob = new Blob(this.chunks, { type: mime });
    const url = URL.createObjectURL(this.recordedBlob);
    this.zone.run(() => {
      this.audioUrl.set(url);
      this.state.set('done');
      const tempAudio = new Audio(url);
      tempAudio.onloadedmetadata = () => this.zone.run(() => this.recordedDuration.set(tempAudio.duration));
    });
    this.drawStaticWaveform();
  }

  private getSupportedMime(): string {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    return types.find(t => MediaRecorder.isTypeSupported(t)) ?? '';
  }

  private startTimer(): void {
    this.startTime = Date.now() - this.elapsed * 1000;
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.elapsed = (Date.now() - this.startTime) / 1000;
      this.zone.run(() => this.timerLabel.set(this.formatTime(this.elapsed)));
    }, 250);
  }

  private setupWaveform(): void {
    this.audioContext = new AudioContext();
    const source = this.audioContext.createMediaStreamSource(this.stream!);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);
    this.drawLiveWaveform();
  }

  private drawLiveWaveform(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || !this.analyser) return;
    const ctx = canvas.getContext('2d')!;
    const buf = new Uint8Array(this.analyser.frequencyBinCount);

    const draw = () => {
      if (this.state() !== 'recording') return;
      this.analyser!.getByteFrequencyData(buf);
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barW = 3;
      const gap = 2;
      const count = Math.floor(canvas.width / (barW + gap));
      const step = Math.floor(buf.length / count);

      for (let i = 0; i < count; i++) {
        const val = buf[i * step] / 255;
        const h = Math.max(4, val * canvas.height * 0.85);
        const x = i * (barW + gap);
        const y = (canvas.height - h) / 2;
        const alpha = 0.5 + val * 0.5;
        ctx.fillStyle = `rgba(255,92,92,${alpha})`;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, 2);
        ctx.fill();
      }
      this.animFrameId = requestAnimationFrame(draw);
    };
    draw();
  }

  private drawStaticWaveform(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const barW = 3;
    const gap = 2;
    const count = Math.floor(canvas.width / (barW + gap));
    for (let i = 0; i < count; i++) {
      const h = Math.max(4, Math.random() * canvas.height * 0.7);
      const x = i * (barW + gap);
      const y = (canvas.height - h) / 2;
      ctx.fillStyle = 'rgba(255,92,92,0.45)';
      ctx.beginPath();
      ctx.roundRect(x, y, barW, h, 2);
      ctx.fill();
    }
  }

  private clearCanvas(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  ngOnDestroy(): void {
    clearInterval(this.timerInterval);
    cancelAnimationFrame(this.animFrameId ?? 0);
    this.stream?.getTracks().forEach(t => t.stop());
    this.audioContext?.close();
    if (this.audioUrl()) URL.revokeObjectURL(this.audioUrl()!);
  }
}
