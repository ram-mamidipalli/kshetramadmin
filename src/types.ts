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
};

export type Community = {
  id: number;
  name: string;
  city: string;
  description: string;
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
  is_published: boolean;
};

export type Priest = {
  id: number;
  name: string;
  specialties: string;
  languages: string;
  experience_years: number;
  base_fee_inr: number;
  city: string;
  is_verified: boolean;
  is_active: boolean;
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
};

export type TourPackage = {
  id: number;
  title: string;
  subtitle: string;
  duration_label: string;
  price_inr: number;
  city: string;
  image_url: string | null;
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

