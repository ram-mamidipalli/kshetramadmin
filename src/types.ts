export type AdminLanguage = 'en' | 'te' | 'hi';
export type TranslationsMap = Partial<Record<AdminLanguage, Record<string, string>>>;

export type PanchangamDay = {
  id?: number;
  panchang_date: string;
  city: string;
  tithi: string;
  nakshatra: string;
  vara: string;
  yoga: string;
  karana: string;
  sunrise: string;
  sunset: string;
  abhijit_muhurtam: string;
  rahukalam: string;
  brahma_muhurtam?: string;
  gulika_kalam?: string;
  yamaganda?: string;
  durmuhurtam?: string;
  festival_note?: string;
  telugu_summary: string;
  source?: string;
  latitude?: number | null;
  longitude?: number | null;
  translations?: TranslationsMap;
};

export type DailyBanner = {
  id?: number;
  title: string;
  subtitle: string;
  badge_label: string;
  image_url: string | null;
  action_route: string;
  is_active: boolean;
  display_order: number;
  published_at: string;
  expires_at: string;
  created_at?: string;
  translations?: TranslationsMap;
};

export type ExclusiveItem = {
  id?: number;
  tag: string;
  title: string;
  subtitle: string;
  bg_color: string;
  image_url: string | null;
  target_route: string;
  show_on_home: boolean;
  is_active: boolean;
  display_order: number;
  translations?: TranslationsMap;
  created_at?: string;
};

export type Community = {
  id: number;
  name: string;
  city: string;
  description: string;
  bio?: string;
  member_count: number;
  pinned_announcement: string;
  is_verified: boolean;
  is_active: boolean;
  channel_mode?: boolean;
  access_level: 'public' | 'approval_required' | 'private' | 'suspended';
  is_auto_discovered: boolean;
  avatar_url: string | null;
  latitude: number | null;
  longitude: number | null;
  translations?: TranslationsMap;
};

export type StoryItem = {
  id: number;
  slug: string;
  title: string;
  telugu_subtitle: string;
  category: 'featured' | 'audio' | 'music' | 'video' | 'sloka' | 'book' | 'yoga';
  media_type: 'audio' | 'video' | 'read' | 'practice';
  duration_label: string;
  summary: string;
  sanskrit_sloka: string;
  body_text: string;
  cover_image_url: string | null;
  media_url: string | null;
  artist_or_author: string;
  is_featured: boolean;
  show_on_home?: boolean;
  is_published: boolean;
  translations?: TranslationsMap;
};

export type Priest = {
  id: number;
  user_id?: string | null;
  name: string;
  specialties: string;
  languages: string;
  experience_years: number;
  base_fee_inr: number;
  city: string;
  bio?: string;
  phone?: string;
  avatar_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_verified: boolean;
  has_gold_badge?: boolean;
  follower_count?: number;
  referred_community_id?: number | null;
  is_active: boolean;
  translations?: TranslationsMap;
};

export type PanditVerification = {
  id: number;
  user_id: string;
  full_name: string;
  phone: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  specialties: string;
  languages: string;
  experience_years: number;
  bio: string;
  referred_community_id: number;
  referrer_note: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string;
  reviewed_at: string | null;
  created_at: string;
  community_name?: string;
};

export type PoojaSamagriList = {
  id: number;
  slug: string;
  priest_id: number;
  created_by: string;
  title: string;
  puja_name: string;
  notes: string;
  items: { name: string; quantity: string; note?: string }[];
  is_public: boolean;
  created_at: string;
};

export type PujaService = {
  id: number;
  title: string;
  subtitle: string;
  category: 'virtual_seva' | 'prasadam' | 'homam' | 'astrology';
  badge_label: string;
  price_inr: number;
  image_url: string | null;
  is_active: boolean;
  translations?: TranslationsMap;
};

export type PujaBooking = {
  id: number;
  user_id: string;
  priest_id: number | null;
  service_id: number | null;
  service_title: string;
  scheduled_date: string;
  sankalpam_gotra: string;
  address: string;
  amount_inr: number;
  status: string;
  is_lotus_reward?: boolean;
  lotus_tier?: number | null;
  created_at: string;
};

export type LocalEvent = {
  id: number;
  title: string;
  city: string;
  venue: string;
  category: string;
  event_date_label: string;
  price_inr: number;
  passes_remaining: number;
  is_featured: boolean;
  is_active: boolean;
  image_url: string | null;
  translations?: TranslationsMap;
};

export type TourPackage = {
  id: number;
  title: string;
  subtitle: string;
  duration_label: string;
  price_inr: number;
  city: string;
  image_url: string | null;
  translations?: TranslationsMap;
};

export type WallpaperItem = {
  id: number;
  title: string;
  category: string;
  image_url: string | null;
};

export type StoreProduct = {
  id: number;
  title: string;
  subtitle: string;
  category: string;
  badge_label: string;
  price_inr: number;
  image_url: string | null;
  in_stock: boolean;
  is_active: boolean;
  translations?: TranslationsMap;
};

export type StoreOrder = {
  id: number;
  user_id: string;
  items: { title: string; qty: number; priceInr: number }[];
  total_inr: number;
  shipping_address: string;
  referral_code: string;
  status: string;
  created_at: string;
};

export type SellerApplication = {
  id: number;
  shop_name: string;
  city: string;
  phone: string;
  product_categories: string;
  status: string;
  created_at: string;
};

export type CommunityVerification = {
  id: number;
  community_id: number;
  submitted_by: string;
  contact_name: string;
  contact_phone: string;
  temple_address: string;
  registration_or_trust_info: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string;
  reviewed_at: string | null;
  created_at: string;
  community_name?: string;
};

export type TourRequest = {
  id: number;
  user_id: string | null;
  destination: string;
  departure_city: string;
  preferred_date: string | null;
  duration_days: number;
  travelers_count: number;
  budget_label?: string | null;
  budget_range?: string | null;
  itinerary_notes: string | null;
  contact_phone: string;
  status: 'pending' | 'quoted' | 'confirmed' | 'completed' | 'cancelled';
  admin_note: string | null;
  created_at: string;
  updated_at?: string;
};

export type SupportTicket = {
  id: number;
  user_id: string | null;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  admin_reply: string | null;
  created_at: string;
};

export type ManagedSectionKey =
  | 'banners'
  | 'exclusives'
  | 'panchangam'
  | 'communities'
  | 'stories'
  | 'puja'
  | 'tours'
  | 'lotus'
  | 'explore_store';

export const MANAGED_SECTION_OPTIONS: {
  key: ManagedSectionKey;
  label: string;
  description: string;
}[] = [
  { key: 'banners', label: 'Daily Banners (24h)', description: 'Publish & expire 24-hour home news banners' },
  { key: 'exclusives', label: 'Home Exclusives', description: 'Curate home exclusive feature cards' },
  { key: 'panchangam', label: 'Panchangam (15-Day)', description: 'Update daily tithi, nakshatra & muhurtams' },
  { key: 'communities', label: 'Communities & Heads', description: 'Temple communities, Golden Tick & heads' },
  { key: 'stories', label: 'Stories & Music', description: 'Multilingual spiritual stories, audio & videos' },
  { key: 'puja', label: 'Pandits & Puja', description: 'Priest verification, services & puja bookings' },
  { key: 'tours', label: 'Tours & Yatras', description: 'Tour packages & custom tour request quotes' },
  { key: 'lotus', label: 'Lotus Rewards', description: 'Lotus task rules & devotee point balances' },
  { key: 'explore_store', label: 'Store, Wallpapers & Support', description: 'Store products, orders, events, wallpapers & tickets' },
];

export type AdminManager = {
  id: number;
  email: string;
  user_id: string | null;
  display_name: string;
  allowed_sections: ManagedSectionKey[];
  is_active: boolean;
  added_by: string | null;
  created_at: string;
  updated_at?: string;
};
