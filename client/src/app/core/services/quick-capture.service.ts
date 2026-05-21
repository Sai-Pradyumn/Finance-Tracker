import { Injectable, signal, computed } from '@angular/core';

export interface ParsedExpense {
  amount: number | null;
  title: string;
  categoryId: string;
  confidence: 'high' | 'medium' | 'low';
  icon: string;
  merchant: string;
}

export interface QuickEntry {
  id: string;
  raw: string;
  amount: number;
  title: string;
  categoryId: string;
  timestamp: number;
}

// Merchant → category mapping (50+ common Indian merchants)
const MERCHANT_CATEGORY_MAP: Record<string, { categoryId: string; icon: string; display: string }> = {
  // Food delivery
  swiggy:   { categoryId: 'food_delivery', icon: '🛵', display: 'Swiggy' },
  zomato:   { categoryId: 'food_delivery', icon: '🛵', display: 'Zomato' },
  dunzo:    { categoryId: 'food_delivery', icon: '🛵', display: 'Dunzo' },
  blinkit:  { categoryId: 'groceries',     icon: '🛒', display: 'Blinkit' },
  zepto:    { categoryId: 'groceries',     icon: '🛒', display: 'Zepto' },
  bigbasket:{ categoryId: 'groceries',     icon: '🛒', display: 'BigBasket' },
  instamart:{ categoryId: 'groceries',     icon: '🛒', display: 'Instamart' },
  dominos:  { categoryId: 'food_delivery', icon: '🍕', display: "Domino's" },
  mcdonalds:{ categoryId: 'dining_out',    icon: '🍟', display: "McDonald's" },
  kfc:      { categoryId: 'dining_out',    icon: '🍗', display: 'KFC' },
  subway:   { categoryId: 'dining_out',    icon: '🥪', display: 'Subway' },
  starbucks:{ categoryId: 'coffee',        icon: '☕', display: 'Starbucks' },
  cafe:     { categoryId: 'coffee',        icon: '☕', display: 'Café' },
  coffee:   { categoryId: 'coffee',        icon: '☕', display: 'Coffee' },
  tea:      { categoryId: 'coffee',        icon: '🍵', display: 'Tea' },
  chai:     { categoryId: 'coffee',        icon: '🍵', display: 'Chai' },
  // Streaming
  netflix:  { categoryId: 'streaming',     icon: '📺', display: 'Netflix' },
  hotstar:  { categoryId: 'streaming',     icon: '📺', display: 'Hotstar' },
  prime:    { categoryId: 'streaming',     icon: '📺', display: 'Prime Video' },
  spotify:  { categoryId: 'streaming',     icon: '🎵', display: 'Spotify' },
  youtube:  { categoryId: 'streaming',     icon: '▶️', display: 'YouTube Premium' },
  jio:      { categoryId: 'subscriptions', icon: '📱', display: 'Jio' },
  airtel:   { categoryId: 'subscriptions', icon: '📱', display: 'Airtel' },
  vi:       { categoryId: 'subscriptions', icon: '📱', display: 'Vi' },
  // Transport
  uber:     { categoryId: 'cab',           icon: '🚕', display: 'Uber' },
  ola:      { categoryId: 'cab',           icon: '🚕', display: 'Ola' },
  rapido:   { categoryId: 'cab',           icon: '🛵', display: 'Rapido' },
  namma:    { categoryId: 'cab',           icon: '🚕', display: 'Namma Yatri' },
  petrol:   { categoryId: 'fuel',          icon: '⛽', display: 'Petrol' },
  diesel:   { categoryId: 'fuel',          icon: '⛽', display: 'Diesel' },
  fuel:     { categoryId: 'fuel',          icon: '⛽', display: 'Fuel' },
  hp:       { categoryId: 'fuel',          icon: '⛽', display: 'HP Petrol' },
  metro:    { categoryId: 'public_transport', icon: '🚇', display: 'Metro' },
  bus:      { categoryId: 'public_transport', icon: '🚌', display: 'Bus' },
  auto:     { categoryId: 'cab',           icon: '🛺', display: 'Auto' },
  // Shopping
  amazon:   { categoryId: 'shopping',      icon: '📦', display: 'Amazon' },
  flipkart: { categoryId: 'shopping',      icon: '📦', display: 'Flipkart' },
  meesho:   { categoryId: 'shopping',      icon: '🛍️', display: 'Meesho' },
  myntra:   { categoryId: 'clothing',      icon: '👗', display: 'Myntra' },
  ajio:     { categoryId: 'clothing',      icon: '👗', display: 'AJIO' },
  // Health
  pharmacy: { categoryId: 'pharmacy',      icon: '💊', display: 'Pharmacy' },
  medplus:  { categoryId: 'pharmacy',      icon: '💊', display: 'MedPlus' },
  apollodm: { categoryId: 'pharmacy',      icon: '💊', display: 'Apollo Pharmacy' },
  gym:      { categoryId: 'gym',           icon: '🏋️', display: 'Gym' },
  // Finance
  emi:      { categoryId: 'emi',           icon: '💳', display: 'EMI' },
  rent:     { categoryId: 'rent',          icon: '🏠', display: 'Rent' },
  electricity: { categoryId: 'utilities',  icon: '⚡', display: 'Electricity' },
  internet: { categoryId: 'internet',      icon: '📶', display: 'Internet' },
  broadband:{ categoryId: 'internet',      icon: '📶', display: 'Broadband' },
  // Generic
  grocery:  { categoryId: 'groceries',     icon: '🛒', display: 'Grocery' },
  groceries:{ categoryId: 'groceries',     icon: '🛒', display: 'Groceries' },
  food:     { categoryId: 'food_dining',   icon: '🍽️', display: 'Food' },
  lunch:    { categoryId: 'food_dining',   icon: '🍱', display: 'Lunch' },
  dinner:   { categoryId: 'food_dining',   icon: '🍽️', display: 'Dinner' },
  breakfast:{ categoryId: 'food_dining',   icon: '🥐', display: 'Breakfast' },
  movie:    { categoryId: 'movies',        icon: '🎬', display: 'Movie' },
  book:     { categoryId: 'books',         icon: '📖', display: 'Book' },
  course:   { categoryId: 'courses',       icon: '🎓', display: 'Course' },
  salon:    { categoryId: 'salon',         icon: '✂️', display: 'Salon' },
  haircut:  { categoryId: 'salon',         icon: '✂️', display: 'Haircut' },
  hotel:    { categoryId: 'hotels',        icon: '🏨', display: 'Hotel' },
  flight:   { categoryId: 'flight',        icon: '✈️', display: 'Flight' },
  doctor:   { categoryId: 'health',        icon: '🏥', display: 'Doctor' },
  hospital: { categoryId: 'health',        icon: '🏥', display: 'Hospital' },
  bill:     { categoryId: 'utilities',     icon: '📄', display: 'Bill' },
};

const AMOUNT_PATTERNS = [
  /(?:rs\.?|₹|inr)\s*(\d+(?:\.\d{1,2})?)/i,
  /(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|₹|inr)/i,
  /^(\d+(?:\.\d{1,2})?)\s/,
  /\s(\d+(?:\.\d{1,2})?)$/,
  /^(\d+(?:\.\d{1,2})?)$/,
];

@Injectable({ providedIn: 'root' })
export class QuickCaptureService {
  private readonly STORAGE_KEY = 'ft_merchant_memory';
  private readonly RECENTS_KEY = 'ft_quick_recents';
  private readonly INBOX_KEY   = 'ft_quick_inbox';

  readonly isOpen = signal(false);

  open():  void { this.isOpen.set(true); }
  close(): void { this.isOpen.set(false); }
  toggle():void { this.isOpen.update(v => !v); }

  // ── Natural Language Parser ──────────────────────────────────────────────
  parse(input: string): ParsedExpense {
    const raw = input.trim();
    if (!raw) return this.emptyParsed();

    let amount: number | null = null;
    let remaining = raw;

    for (const pattern of AMOUNT_PATTERNS) {
      const match = raw.match(pattern);
      if (match) {
        amount = parseFloat(match[1]);
        remaining = raw.replace(match[0], '').trim();
        break;
      }
    }

    const words = remaining.toLowerCase().split(/\s+/).filter(Boolean);
    const learned = this.getLearnedMerchants();

    for (const word of words) {
      if (learned[word]) {
        const cfg = learned[word];
        return {
          amount,
          title: cfg.display,
          categoryId: cfg.categoryId,
          confidence: 'high',
          icon: cfg.icon,
          merchant: word,
        };
      }
      const builtIn = MERCHANT_CATEGORY_MAP[word];
      if (builtIn) {
        return {
          amount,
          title: builtIn.display,
          categoryId: builtIn.categoryId,
          confidence: 'high',
          icon: builtIn.icon,
          merchant: word,
        };
      }
    }

    // Partial match
    for (const word of words) {
      for (const [key, cfg] of Object.entries(MERCHANT_CATEGORY_MAP)) {
        if (key.startsWith(word) || word.startsWith(key)) {
          return {
            amount,
            title: cfg.display,
            categoryId: cfg.categoryId,
            confidence: 'medium',
            icon: cfg.icon,
            merchant: key,
          };
        }
      }
    }

    const title = remaining || raw;
    return {
      amount,
      title: title.slice(0, 60),
      categoryId: 'other',
      confidence: 'low',
      icon: '💰',
      merchant: '',
    };
  }

  // ── Merchant Memory ──────────────────────────────────────────────────────
  learnMerchant(merchant: string, categoryId: string, display: string, icon: string): void {
    if (!merchant) return;
    const learned = this.getLearnedMerchants();
    learned[merchant.toLowerCase()] = { categoryId, display, icon };
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(learned));
    } catch {}
  }

  private getLearnedMerchants(): Record<string, { categoryId: string; display: string; icon: string }> {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) ?? '{}');
    } catch { return {}; }
  }

  // ── Recents ──────────────────────────────────────────────────────────────
  getRecents(): QuickEntry[] {
    try {
      return JSON.parse(localStorage.getItem(this.RECENTS_KEY) ?? '[]');
    } catch { return []; }
  }

  addRecent(entry: Omit<QuickEntry, 'id' | 'timestamp'>): void {
    const recents = this.getRecents();
    const newEntry: QuickEntry = { ...entry, id: crypto.randomUUID(), timestamp: Date.now() };
    const updated = [newEntry, ...recents.filter(r => r.raw !== entry.raw)].slice(0, 10);
    try { localStorage.setItem(this.RECENTS_KEY, JSON.stringify(updated)); } catch {}
  }

  getSuggestions(prefix: string): QuickEntry[] {
    if (prefix.length < 1) return this.getRecents().slice(0, 5);
    const lc = prefix.toLowerCase();
    return this.getRecents().filter(r => r.raw.toLowerCase().startsWith(lc)).slice(0, 5);
  }

  // ── Quick Inbox ──────────────────────────────────────────────────────────
  getInboxItems(): QuickEntry[] {
    try { return JSON.parse(localStorage.getItem(this.INBOX_KEY) ?? '[]'); } catch { return []; }
  }

  addToInbox(entry: Omit<QuickEntry, 'id' | 'timestamp'>): void {
    const items = this.getInboxItems();
    const newEntry: QuickEntry = { ...entry, id: crypto.randomUUID(), timestamp: Date.now() };
    try { localStorage.setItem(this.INBOX_KEY, JSON.stringify([newEntry, ...items].slice(0, 50))); } catch {}
  }

  removeFromInbox(id: string): void {
    const items = this.getInboxItems().filter(i => i.id !== id);
    try { localStorage.setItem(this.INBOX_KEY, JSON.stringify(items)); } catch {}
  }

  clearInbox(): void {
    try { localStorage.removeItem(this.INBOX_KEY); } catch {}
  }

  private emptyParsed(): ParsedExpense {
    return { amount: null, title: '', categoryId: 'other', confidence: 'low', icon: '💰', merchant: '' };
  }
}
