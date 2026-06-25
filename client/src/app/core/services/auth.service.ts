import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map, catchError, throwError } from 'rxjs';
import { StorageService } from './storage.service';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse, User, AuthResponse } from '../../shared/types/index';

interface LoginInput { email: string; password: string; }
interface RegisterInput { name: string; email: string; password: string; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly storage = inject(StorageService);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  readonly currentUser = signal<User | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isLoading = signal(false);

  constructor() {
    this.loadUserFromStorage();
  }

  private loadUserFromStorage(): void {
    const token = this.storage.get<string>('accessToken');
    const user = this.storage.get<User>('currentUser');
    if (token && user) {
      this.currentUser.set(user);
    }
  }

  login(credentials: LoginInput): Observable<AuthResponse> {
    // withCredentials so the server can set the httpOnly refresh-token cookie.
    return this.http.post<ApiSuccessResponse<AuthResponse>>(`${this.baseUrl}/login`, credentials, { withCredentials: true }).pipe(
      map(r => r.data),
      tap(auth => this.storeAuth(auth)),
      catchError(err => throwError(() => err))
    );
  }

  register(data: RegisterInput): Observable<AuthResponse> {
    return this.http.post<ApiSuccessResponse<AuthResponse>>(`${this.baseUrl}/register`, data, { withCredentials: true }).pipe(
      map(r => r.data),
      tap(auth => this.storeAuth(auth)),
      catchError(err => throwError(() => err))
    );
  }

  logout(): void {
    this.http.post(`${this.baseUrl}/logout`, {}, { withCredentials: true }).subscribe({ error: () => { /* silent */ } });
    this.clearAuth();
    void this.router.navigate(['/auth/login']);
  }

  refreshToken(): Observable<{ accessToken: string }> {
    // The refresh token rides in the httpOnly cookie; nothing to send in the body.
    return this.http.post<ApiSuccessResponse<{ accessToken: string }>>(
      `${this.baseUrl}/refresh`,
      {},
      { withCredentials: true }
    ).pipe(
      map(r => r.data),
      tap(tokens => {
        this.storage.set('accessToken', tokens.accessToken);
      })
    );
  }

  forgotPassword(email: string): Observable<void> {
    return this.http.post<ApiSuccessResponse<void>>(`${this.baseUrl}/forgot-password`, { email }).pipe(map(() => undefined));
  }

  resetPassword(token: string, password: string): Observable<void> {
    return this.http.post<ApiSuccessResponse<void>>(`${this.baseUrl}/reset-password`, { token, password }).pipe(map(() => undefined));
  }

  verifyEmail(token: string): Observable<void> {
    return this.http.post<ApiSuccessResponse<void>>(`${this.baseUrl}/verify-email`, { token }).pipe(
      map(() => undefined),
      tap(() => {
        const u = this.currentUser();
        if (u) this.updateCurrentUser({ ...u, isEmailVerified: true });
      })
    );
  }

  resendVerification(email: string): Observable<void> {
    return this.http.post<ApiSuccessResponse<void>>(`${this.baseUrl}/resend-verification`, { email }).pipe(map(() => undefined));
  }

  updateProfile(data: Partial<User>): Observable<User> {
    return this.http.patch<ApiSuccessResponse<User>>(`${environment.apiUrl}/users/profile`, data).pipe(
      map(r => r.data),
      tap(user => this.updateCurrentUser(user))
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.patch<ApiSuccessResponse<void>>(`${environment.apiUrl}/users/change-password`, { currentPassword, newPassword }).pipe(
      map(() => undefined)
    );
  }

  uploadAvatar(file: File): Observable<string> {
    const form = new FormData();
    form.append('avatar', file);
    return this.http.post<{ success: boolean; data: { avatarUrl: string } }>(
      `${environment.apiUrl}/users/avatar`, form
    ).pipe(
      map(r => r.data.avatarUrl),
      tap(avatarUrl => {
        const user = this.currentUser();
        if (user) this.updateCurrentUser({ ...user, avatar: avatarUrl });
      })
    );
  }

  removeAvatar(): Observable<void> {
    return this.http.delete<{ success: boolean }>(`${environment.apiUrl}/users/avatar`).pipe(
      map(() => undefined),
      tap(() => {
        const user = this.currentUser();
        if (user) this.updateCurrentUser({ ...user, avatar: undefined });
      })
    );
  }

  resolveAvatarUrl(avatar: string | undefined | null): string | null {
    if (!avatar) return null;
    if (avatar.startsWith('builtin:')) return null; // handled via emoji in templates
    if (avatar.startsWith('http')) return avatar;
    return environment.apiUrl.replace('/api', '') + avatar;
  }

  getBuiltinAvatarEmoji(avatar: string | undefined | null): string | null {
    if (!avatar?.startsWith('builtin:')) return null;
    const id = avatar.slice(8);
    const map: Record<string, string> = {
      av_warrior: '🦸', av_sage: '🧙', av_fox: '🦊', av_panda: '🐼',
      av_astronaut: '👨‍🚀', av_ninja: '🥷', av_robot: '🤖', av_unicorn: '🦄',
      av_dragon: '🐉', av_crystal: '💎', av_phoenix: '🔥', av_alien: '👽',
    };
    return map[id] ?? null;
  }

  getBuiltinAvatarRing(avatar: string | undefined | null): string | null {
    if (!avatar?.startsWith('builtin:')) return null;
    const id = avatar.slice(8);
    const rings: Record<string, string> = {
      av_warrior:   'linear-gradient(135deg,#FF5C5C,#FF3B30)',
      av_sage:      'linear-gradient(135deg,#8b5cf6,#6d28d9)',
      av_fox:       'linear-gradient(135deg,#f59e0b,#d97706)',
      av_panda:     'linear-gradient(135deg,#10b981,#047857)',
      av_astronaut: 'linear-gradient(135deg,#0ea5e9,#0369a1)',
      av_ninja:     'linear-gradient(135deg,#1f2937,#374151)',
      av_robot:     'linear-gradient(135deg,#6366f1,#4f46e5)',
      av_unicorn:   'linear-gradient(135deg,#ec4899,#be185d)',
      av_dragon:    'linear-gradient(135deg,#ef4444,#991b1b)',
      av_crystal:   'linear-gradient(135deg,#06b6d4,#0e7490)',
      av_phoenix:   'linear-gradient(135deg,#f97316,#c2410c)',
      av_alien:     'linear-gradient(135deg,#4ade80,#16a34a)',
    };
    return rings[id] ?? null;
  }

  updateCurrentUser(user: User): void {
    this.currentUser.set(user);
    this.storage.set('currentUser', user);
  }

  private storeAuth(auth: AuthResponse): void {
    this.storage.set('accessToken', auth.accessToken);
    this.storage.set('currentUser', auth.user);
    this.currentUser.set(auth.user);
  }

  private clearAuth(): void {
    this.storage.remove('accessToken');
    this.storage.remove('refreshToken'); // legacy cleanup for already-logged-in users
    this.storage.remove('currentUser');
    this.currentUser.set(null);
  }
}
