export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  group: string;
}

export const EXPENSE_CATEGORIES: readonly Category[] = [
  // Food & Dining
  { id: 'food_dining',      name: 'Food & Dining',       icon: '🍽️', color: '#F59E0B', group: 'Food & Dining' },
  { id: 'groceries',        name: 'Groceries',           icon: '🛒', color: '#D97706', group: 'Food & Dining' },
  { id: 'food_delivery',    name: 'Food Delivery',       icon: '🛵', color: '#F97316', group: 'Food & Dining' },
  { id: 'coffee',           name: 'Coffee & Snacks',     icon: '☕', color: '#92400E', group: 'Food & Dining' },
  { id: 'dining_out',       name: 'Dining Out',          icon: '🍴', color: '#B45309', group: 'Food & Dining' },
  { id: 'bar',              name: 'Bar & Nightlife',     icon: '🍸', color: '#78350F', group: 'Food & Dining' },
  // Transport
  { id: 'transport',        name: 'Transportation',      icon: '🚗', color: '#3B82F6', group: 'Transport' },
  { id: 'fuel',             name: 'Fuel & Petrol',       icon: '⛽', color: '#1D4ED8', group: 'Transport' },
  { id: 'cab',              name: 'Cab & Ride-share',    icon: '🚕', color: '#2563EB', group: 'Transport' },
  { id: 'public_transport', name: 'Metro & Bus',         icon: '🚌', color: '#1E40AF', group: 'Transport' },
  { id: 'vehicle_service',  name: 'Vehicle Service',     icon: '🔧', color: '#1D4ED8', group: 'Transport' },
  { id: 'parking',          name: 'Parking & Tolls',     icon: '🅿️', color: '#1E3A8A', group: 'Transport' },
  { id: 'flight',           name: 'Flights',             icon: '🛫', color: '#0369A1', group: 'Transport' },
  // Housing
  { id: 'rent',             name: 'Rent',                icon: '🏠', color: '#8B5CF6', group: 'Housing' },
  { id: 'utilities',        name: 'Electricity & Gas',   icon: '⚡', color: '#7C3AED', group: 'Housing' },
  { id: 'internet',         name: 'Internet & Cable',    icon: '📶', color: '#6D28D9', group: 'Housing' },
  { id: 'home_maintenance', name: 'Home Maintenance',    icon: '🛠️', color: '#5B21B6', group: 'Housing' },
  { id: 'home_loan',        name: 'Home Loan EMI',       icon: '🏦', color: '#4C1D95', group: 'Housing' },
  // Health
  { id: 'health',           name: 'Health & Medical',    icon: '🏥', color: '#10B981', group: 'Health' },
  { id: 'pharmacy',         name: 'Pharmacy',            icon: '💊', color: '#059669', group: 'Health' },
  { id: 'gym',              name: 'Gym & Fitness',       icon: '🏋️', color: '#047857', group: 'Health' },
  { id: 'dental',           name: 'Dental Care',         icon: '🦷', color: '#065F46', group: 'Health' },
  { id: 'mental_health',    name: 'Mental Health',       icon: '🧠', color: '#0F766E', group: 'Health' },
  { id: 'health_insurance', name: 'Health Insurance',    icon: '🛡️', color: '#0D9488', group: 'Health' },
  // Shopping
  { id: 'shopping',         name: 'Shopping',            icon: '🛍️', color: '#F97316', group: 'Shopping' },
  { id: 'clothing',         name: 'Clothing & Fashion',  icon: '👗', color: '#EA580C', group: 'Shopping' },
  { id: 'electronics',      name: 'Electronics',         icon: '💻', color: '#C2410C', group: 'Shopping' },
  { id: 'appliances',       name: 'Home Appliances',     icon: '🏠', color: '#9A3412', group: 'Shopping' },
  { id: 'furniture',        name: 'Furniture & Decor',   icon: '🪑', color: '#7C2D12', group: 'Shopping' },
  // Entertainment
  { id: 'entertainment',    name: 'Entertainment',       icon: '🎬', color: '#EC4899', group: 'Entertainment' },
  { id: 'movies',           name: 'Movies & Cinema',     icon: '🎥', color: '#DB2777', group: 'Entertainment' },
  { id: 'gaming',           name: 'Gaming',              icon: '🎮', color: '#BE185D', group: 'Entertainment' },
  { id: 'streaming',        name: 'OTT & Streaming',     icon: '📺', color: '#9D174D', group: 'Entertainment' },
  { id: 'events',           name: 'Events & Shows',      icon: '🎭', color: '#831843', group: 'Entertainment' },
  { id: 'sports',           name: 'Sports & Recreation', icon: '⚽', color: '#DC2626', group: 'Entertainment' },
  // Education
  { id: 'education',        name: 'Education',           icon: '📚', color: '#6366F1', group: 'Education' },
  { id: 'courses',          name: 'Online Courses',      icon: '🎓', color: '#4F46E5', group: 'Education' },
  { id: 'books',            name: 'Books & Stationery',  icon: '📖', color: '#4338CA', group: 'Education' },
  { id: 'tuition',          name: 'Coaching & Tuition',  icon: '🏫', color: '#3730A3', group: 'Education' },
  // Travel
  { id: 'travel',           name: 'Travel & Vacation',   icon: '✈️', color: '#0EA5E9', group: 'Travel' },
  { id: 'hotels',           name: 'Hotels & Stay',       icon: '🏨', color: '#0284C7', group: 'Travel' },
  { id: 'travel_activities',name: 'Travel Activities',   icon: '🗺️', color: '#0369A1', group: 'Travel' },
  // Personal Care
  { id: 'personal_care',    name: 'Personal Care',       icon: '💆', color: '#A78BFA', group: 'Personal Care' },
  { id: 'salon',            name: 'Salon & Grooming',    icon: '✂️', color: '#7C3AED', group: 'Personal Care' },
  { id: 'skincare',         name: 'Beauty & Skincare',   icon: '💄', color: '#C084FC', group: 'Personal Care' },
  // Finance
  { id: 'investments',      name: 'Investments',         icon: '📈', color: '#059669', group: 'Finance' },
  { id: 'mutual_funds',     name: 'Mutual Funds SIP',    icon: '💰', color: '#047857', group: 'Finance' },
  { id: 'insurance',        name: 'Insurance Premium',   icon: '📋', color: '#065F46', group: 'Finance' },
  { id: 'emi',              name: 'EMI & Loans',         icon: '💳', color: '#14532D', group: 'Finance' },
  { id: 'taxes',            name: 'Taxes',               icon: '🧾', color: '#166534', group: 'Finance' },
  // Social
  { id: 'gifts',            name: 'Gifts & Presents',    icon: '🎁', color: '#E11D48', group: 'Social' },
  { id: 'charity',          name: 'Charity & Donations', icon: '❤️', color: '#BE123C', group: 'Social' },
  { id: 'festivals',        name: 'Festivals & Events',  icon: '🪔', color: '#F43F5E', group: 'Social' },
  { id: 'wedding',          name: 'Wedding & Functions', icon: '💒', color: '#FB7185', group: 'Social' },
  // Family & Subscriptions
  { id: 'kids',             name: 'Kids & Family',       icon: '👶', color: '#0891B2', group: 'Family' },
  { id: 'pets',             name: 'Pet Care',            icon: '🐾', color: '#0E7490', group: 'Family' },
  { id: 'subscriptions',    name: 'Subscriptions',       icon: '📱', color: '#F43F5E', group: 'Family' },
  // Work & Other
  { id: 'office',           name: 'Office & Work',       icon: '💼', color: '#64748B', group: 'Work' },
  { id: 'laundry',          name: 'Laundry & Cleaning',  icon: '🧺', color: '#6B7280', group: 'Work' },
  { id: 'bank_charges',     name: 'Bank Charges',        icon: '🏧', color: '#374151', group: 'Work' },
  { id: 'other',            name: 'Other',               icon: '📦', color: '#6B7280', group: 'Other' },
] as const;

export const CATEGORY_MAP = new Map(EXPENSE_CATEGORIES.map(c => [c.id, c]));

export const getCategoryName = (categoryId: string): string =>
  CATEGORY_MAP.get(categoryId)?.name ?? 'Unknown';
