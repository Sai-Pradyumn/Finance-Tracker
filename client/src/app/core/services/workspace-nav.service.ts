import { Injectable, inject, signal, computed } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

export interface NavItem {
  route: string;
  label: string;
  emoji: string;
  keywords: string[];
  badge?: string;
  badgeColor?: string;
}

export interface NavSection {
  id: string;
  label: string;
  color?: string;   // accent color for section header dot + active tint
  icon?: string;    // optional emoji prefix shown beside label
  items: NavItem[];
  defaultCollapsed?: boolean;
}

export const ALL_SECTIONS: NavSection[] = [
  // ─── Core (no header) ───────────────────────────────────────────────────────
  {
    id: 'core',
    label: '',
    items: [
      { route: '/dashboard', label: 'Dashboard',  emoji: '📊', keywords: ['home', 'overview', 'summary', 'stats'] },
      { route: '/today',     label: 'Today',       emoji: '☀️', keywords: ['daily', 'now', 'current', 'pulse'] },
    ],
  },

  // ─── Money In & Out ─────────────────────────────────────────────────────────
  {
    id: 'transactions',
    label: 'Money In & Out',
    color: '#FF5C5C',
    items: [
      { route: '/expenses',      label: 'Expenses',        emoji: '💸', keywords: ['spending', 'transactions', 'costs', 'purchase'] },
      { route: '/income',        label: 'Income',           emoji: '💰', keywords: ['earnings', 'salary', 'revenue', 'pay'] },
      { route: '/transfers',     label: 'Transfers',        emoji: '↔️', keywords: ['move money', 'between accounts', 'send'] },
      { route: '/split',         label: 'Split & Settle',   emoji: '👥', keywords: ['friends', 'split bill', 'owe', 'share'] },
      { route: '/subscriptions', label: 'Subscriptions',    emoji: '🔁', keywords: ['recurring', 'renewal', 'streaming', 'netflix'] },
      { route: '/subaudit',      label: 'Cost Per Use',     emoji: '🔍', keywords: ['subscription audit', 'value', 'worth', 'cpu'] },
    ],
  },

  // ─── Plan & Grow ────────────────────────────────────────────────────────────
  {
    id: 'planning',
    label: 'Plan & Grow',
    color: '#10B981',
    items: [
      { route: '/budgets',     label: 'Budgets',       emoji: '🎯', keywords: ['limits', 'allocate', 'monthly', 'category budget'] },
      { route: '/goals',       label: 'Goals',          emoji: '⭐', keywords: ['savings goal', 'target', 'dream', 'save for'] },
      { route: '/networth',    label: 'Net Worth',      emoji: '💎', keywords: ['assets', 'liabilities', 'wealth', 'balance sheet'] },
      { route: '/investments', label: 'FD / RD / SIP',  emoji: '💹', keywords: ['fixed deposit', 'mutual fund', 'sip', 'rd', 'invest'] },
      { route: '/debt',        label: 'Debt & EMI',     emoji: '🏦', keywords: ['loan', 'credit', 'emi', 'mortgage', 'repay'] },
      { route: '/tax',         label: 'Tax Planning',   emoji: '📋', keywords: ['80c', 'itr', 'deduction', 'tax saving'] },
    ],
  },

  // ─── Intelligence ───────────────────────────────────────────────────────────
  {
    id: 'intelligence',
    label: 'Intelligence',
    color: '#8B5CF6',
    items: [
      { route: '/ai-copilot', label: 'AI Copilot',        emoji: '🤖', keywords: ['ai', 'insights', 'recommendations', 'smart', 'assistant'] },
      { route: '/analytics',  label: 'Analytics',          emoji: '📈', keywords: ['charts', 'data', 'trends', 'graphs'] },
      { route: '/pulse',      label: 'Financial Pulse',    emoji: '💓', keywords: ['health', 'vital signs', 'live', 'score'] },
      { route: '/behavioral', label: 'Behavioral Finance', emoji: '🧠', keywords: ['psychology', 'bias', 'habits', 'spending behavior'] },
      { route: '/cashflow',   label: 'Cash Flow',          emoji: '🌊', keywords: ['flow', 'forecast', 'projection', 'in out'] },
      { route: '/heatmap',    label: 'Spend Heatmap',      emoji: '🗓️', keywords: ['calendar', 'daily', 'frequency', 'heat'] },
      { route: '/merchants',  label: 'Merchants',           emoji: '🏪', keywords: ['shops', 'stores', 'vendors', 'where i shop'] },
    ],
  },

  // ─── Future Self ────────────────────────────────────────────────────────────
  {
    id: 'future-self',
    label: 'Future Self',
    color: '#0EA5E9',
    items: [
      { route: '/simulator',  label: 'What-If Simulator',  emoji: '🧪', keywords: ['scenario', 'model', 'forecast', 'simulate'] },
      { route: '/afford',     label: 'Can I Afford?',       emoji: '🧮', keywords: ['calculator', 'purchase', 'decision', 'afford'] },
      { route: '/velocity',   label: 'Wealth Velocity',     emoji: '🚀', keywords: ['growth', 'rate', 'momentum', 'speed'] },
      { route: '/runway',     label: 'Emergency Runway',    emoji: '🛬', keywords: ['emergency fund', 'months', 'safety', 'cushion'] },
      { route: '/future',     label: '2050 Self',            emoji: '🔮', keywords: ['future self', 'projection', 'retirement', 'long term'] },
      { route: '/lifeevents', label: 'Life Events',          emoji: '📅', keywords: ['wedding', 'house', 'car', 'major purchase', 'milestone'] },
      { route: '/invisible',  label: 'Invisible Wealth',    emoji: '🙈', keywords: ['hidden costs', 'opportunity cost', 'unseen'] },
      { route: '/focus',      label: 'Focus Session',        emoji: '🧘', keywords: ['deep work', 'distraction free', 'concentrate'] },
    ],
  },

  // ─── Deep Dive (collapsed) ──────────────────────────────────────────────────
  {
    id: 'deep-dive',
    label: 'Deep Dive',
    color: '#F59E0B',
    defaultCollapsed: true,
    items: [
      { route: '/replay',      label: 'Financial Replay',      emoji: '🎬', keywords: ['review', 'month in review', 'highlight reel'] },
      { route: '/regret',      label: 'Regret Ledger',          emoji: '😢', keywords: ['regret', 'bad purchases', 'waste', 'buyer remorse'] },
      { route: '/lifehours',   label: 'Life-Hours',              emoji: '⏰', keywords: ['time value', 'hours of work', 'hourly cost'] },
      { route: '/depmap',      label: 'Dependency Map',          emoji: '🕸️', keywords: ['dependencies', 'essential', 'optional', 'necessity'] },
      { route: '/stress',      label: 'Stress Budget',           emoji: '😤', keywords: ['mental load', 'cognitive', 'stress cost'] },
      { route: '/twin',        label: 'Financial Twin',          emoji: '👯', keywords: ['comparison', 'peer', 'benchmark', 'average'] },
      { route: '/values',      label: 'Values Alignment',        emoji: '❤️', keywords: ['priorities', 'alignment', 'meaning', 'purpose'] },
      { route: '/payday',      label: 'Payday Patterns',         emoji: '💵', keywords: ['salary day', 'spending spike', 'pattern', 'payday'] },
      { route: '/parkinson',   label: 'Lifestyle Inflation',     emoji: '📈', keywords: ['lifestyle creep', 'parkinson', 'inflation', 'upgrade'] },
      { route: '/pricememory', label: 'Price Memory',            emoji: '🏷️', keywords: ['price history', 'remember', 'compare prices'] },
      { route: '/anxiety',     label: 'Anxiety Index',           emoji: '😰', keywords: ['stress', 'financial health', 'worry', 'fear'] },
      { route: '/pledge',      label: 'Money Pledge',            emoji: '✅', keywords: ['commitment', 'promise', 'habit', 'vow'] },
      { route: '/obituary',    label: 'Financial Obituary',      emoji: '📜', keywords: ['legacy', 'estate', 'end', 'life review'] },
    ],
  },

  // ─── Journal & Records (collapsed) ──────────────────────────────────────────
  {
    id: 'journal',
    label: 'Journal & Records',
    color: '#3B82F6',
    defaultCollapsed: true,
    items: [
      { route: '/calendar',       label: 'Calendar',            emoji: '📆', keywords: ['month', 'schedule', 'calendar', 'financial calendar'] },
      { route: '/activity',       label: 'Activity Feed',       emoji: '⚡', keywords: ['history', 'log', 'feed', 'recent'] },
      { route: '/timeline',       label: 'Timeline',            emoji: '📅', keywords: ['history', 'chronological', 'past', 'journey'] },
      { route: '/notes',          label: 'Sticky Notes',        emoji: '📝', keywords: ['notes', 'sticky', 'memo', 'workspace', 'canvas'] },
      { route: '/health',         label: 'Financial Health',    emoji: '❤️‍🩹', keywords: ['score', 'health', 'grade', 'financial fitness'] },
      { route: '/bookmarks',      label: 'Bookmarks',           emoji: '🔖', keywords: ['saved', 'bookmarks', 'pinned items', 'saved items'] },
      { route: '/gamification',   label: 'Achievements',        emoji: '🏆', keywords: ['badges', 'points', 'streak', 'awards'] },
      { route: '/milestones',     label: 'Milestones',          emoji: '⭐', keywords: ['achievement', 'reached', 'goal hit', 'celebrate'] },
      { route: '/challenges',     label: 'Challenges',          emoji: '🏅', keywords: ['challenge', 'habit', 'streak', 'compete'] },
      { route: '/wins',           label: 'Negotiation Wins',    emoji: '🎖️', keywords: ['saved', 'negotiated', 'discounts', 'deal'] },
      { route: '/reports',        label: 'Reports',             emoji: '📄', keywords: ['pdf', 'export', 'summary', 'download'] },
      { route: '/tags',           label: 'Tag Analytics',       emoji: '🏷️', keywords: ['tags', 'labels', 'tag spending'] },
      { route: '/spending-rules', label: 'Spending Rules',      emoji: '⚡', keywords: ['auto categorize', 'rules', 'automation', 'regex'] },
    ],
  },

  // ─── Secure & Tools (collapsed) ─────────────────────────────────────────────
  {
    id: 'tools',
    label: 'Secure & Tools',
    color: '#64748B',
    defaultCollapsed: true,
    items: [
      { route: '/vault',       label: 'The Vault',    emoji: '🔐', keywords: ['secure', 'private', 'encrypted', 'secret', 'pin', 'aes'] },
      { route: '/attachments', label: 'Attachments',  emoji: '📎', keywords: ['files', 'uploads', 'attachments', 'documents', 'images', 'receipts'] },
      { route: '/archaeology', label: 'Archaeology',  emoji: '⛏️', keywords: ['old expenses', 'dig', 'history', 'past'] },
      { route: '/timecapsule', label: 'Time Capsule', emoji: '💊', keywords: ['future message', 'open later', 'capsule'] },
      { route: '/trash',       label: 'Trash',        emoji: '🗑️', keywords: ['deleted', 'restore', 'recycle bin', 'trash'] },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = ALL_SECTIONS.flatMap(s => s.items);

export interface RecentRoute {
  route: string;
  label: string;
  emoji: string;
  ts: number;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceNavService {
  private readonly router = inject(Router);

  readonly favorites        = signal<string[]>(this.loadFromStorage('wns_favorites', []));
  readonly recentRoutes     = signal<RecentRoute[]>(this.loadFromStorage('wns_recents', []));
  readonly collapsedSections = signal<string[]>(
    this.loadFromStorage('wns_collapsed', ['deep-dive', 'journal', 'tools'])
  );
  readonly searchQuery    = signal('');
  readonly showRecents    = signal(true);
  readonly showFavorites  = signal(true);
  readonly showBookmarks  = signal(true);

  readonly favoriteItems = computed<NavItem[]>(() =>
    this.favorites()
      .map(route => ALL_NAV_ITEMS.find(n => n.route === route)!)
      .filter(Boolean)
  );

  readonly filteredItems = computed<NavItem[] | null>(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return null;
    return ALL_NAV_ITEMS.filter(item =>
      item.label.toLowerCase().includes(q) ||
      item.keywords.some(k => k.toLowerCase().includes(q)) ||
      item.route.toLowerCase().includes(q)
    );
  });

  constructor() {
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(e => this.trackRoute((e as NavigationEnd).urlAfterRedirects));
  }

  private trackRoute(url: string): void {
    const route = url.split('?')[0];
    const item = ALL_NAV_ITEMS.find(n => n.route === route);
    if (!item) return;

    const existing = this.recentRoutes();
    const filtered = existing.filter(r => r.route !== route);
    const updated: RecentRoute[] = [
      { route, label: item.label, emoji: item.emoji, ts: Date.now() },
      ...filtered,
    ].slice(0, 6);
    this.recentRoutes.set(updated);
    this.saveToStorage('wns_recents', updated);
  }

  toggleFavorite(route: string): void {
    const favs = this.favorites();
    const updated = favs.includes(route) ? favs.filter(f => f !== route) : [...favs, route];
    this.favorites.set(updated);
    this.saveToStorage('wns_favorites', updated);
  }

  isFavorite(route: string): boolean {
    return this.favorites().includes(route);
  }

  toggleSection(sectionId: string): void {
    const collapsed = this.collapsedSections();
    const updated = collapsed.includes(sectionId)
      ? collapsed.filter(s => s !== sectionId)
      : [...collapsed, sectionId];
    this.collapsedSections.set(updated);
    this.saveToStorage('wns_collapsed', updated);
  }

  isSectionCollapsed(sectionId: string): boolean {
    return this.collapsedSections().includes(sectionId);
  }

  getSectionColor(route: string): string {
    const section = ALL_SECTIONS.find(s => s.items.some(i => i.route === route));
    return section?.color ?? '#FF5C5C';
  }

  relativeTime(ts: number): string {
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    return `${Math.floor(hr / 24)}d ago`;
  }

  private loadFromStorage<T>(key: string, defaultValue: T): T {
    try {
      const stored = localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : defaultValue;
    } catch {
      return defaultValue;
    }
  }

  private saveToStorage<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* quota exceeded — ignore */ }
  }
}
