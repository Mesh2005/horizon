// Shared data shapes used by the server and the React screens.

import type { PublicCheck } from './legal';

export type Role = 'admin' | 'office' | 'field' | 'partner';

export interface SessionUser { id: number; name: string; username: string; role: Role; /** Sees the owner of each land. A super admin has the role "admin". */ super: boolean; picture?: string | null; theme?: string | null }

export interface Land {
  id: number;
  land_code: string;
  road_facing: string | null;
  perches: number | null;
  acres: number | null;
  total_perches: number | null;
  price_per_perch: number | null;
  price_per_acre: number | null;
  total_price: number | null;
  /** 1 = the price is open to offers */
  negotiable?: number;
  property_type: string | null;
  deed_type: string | null;
  distance_km: number | null;
  town: string | null;
  city: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  location: string | null;
  maps_link: string | null;
  lat: number | null;
  lng: number | null;
  pin_from: 'map' | 'link' | 'none' | null;
  selling_points: string | null;
  status: string;
  date_added: string | null;
  lead_source: string | null;
  notes: string | null;
  is_public: number;
  public_title: string | null;
  public_description: string | null;
  /** See lib/legal.ts. Missing until the database has the column. */
  legal_checks?: string | null;
  created_by: number | null;
  updated_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface LandRow extends Land {
  photo_count: number;
  deed_count: number;
  visit_count: number;
  last_visit: string | null;
  cover_id: number | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  price_check: 'OK' | 'Check price' | null;
  /** The last time somebody did something for this land. */
  last_action?: string | null;
}

/** A price of a land and the day it was given. */
export interface PriceStep { at: string; by: string | null; price: number | null }

/** A private page with lands for one buyer. `at` and `until` are milliseconds. */
export interface Share { token: string; buyer_id: number; buyer: string; lands: number[]; by: string; at: number; until: number }

export interface Photo {
  id: number; land_id: number; visit_id: number | null; kind: 'property' | 'deed'; filename: string;
  original_name: string | null; show_public: number; is_cover: number; uploaded_by: number | null;
  uploaded_by_name?: string | null; sort: number; created_at: string;
}

export interface Visit {
  id: number; land_id: number; user_id: number | null; user_name?: string | null; visit_date: string;
  notes: string | null; lat: number | null; lng: number | null; created_at: string;
}

export interface VisitFeedRow extends Visit {
  land_code: string; town: string | null; location: string | null; road_facing: string | null;
  photo_count: number; deed_count: number; photos: { id: number; kind: string }[];
}

export interface Activity {
  id: number; user_id: number | null; land_id: number | null; action: string; details: string | null;
  created_at: string; user_name?: string | null; land_code?: string | null;
}

export interface LandDetail extends LandRow { photos: Photo[]; visits: Visit[]; activity: Activity[]; prices?: PriceStep[]; views?: { all: number; month: number; inquiries: number } }

export interface Buyer {
  id: number; name: string; phone: string | null; email: string | null;
  budget_min: number | null; budget_max: number | null; perches_min: number | null; perches_max: number | null;
  property_types: string | null; areas: string | null; max_distance_km: number | null; must_have: string | null;
  status: string; stage: string | null; source: string | null; notes: string | null; created_by: number | null;
  created_at: string; updated_at: string; created_by_name?: string | null; match_count?: number | null;
}

export interface MatchResult { pct: number; reasons: string[]; misses: string[] }

/** A buyer and a land that fit each other. */
export interface MatchAlert {
  id: number; pct: number; created_at: string; buyer_id: number; buyer_name: string; buyer_phone: string | null;
  land_id: number; land_code: string; town: string | null; location: string | null; total_price: number | null; total_perches: number | null;
}
export interface InquiryAlert { id: number; kind: Inquiry['kind']; name: string; area: string | null; land_code: string | null; created_at: string }
export interface Alerts { inquiries: number; seen: number; items: MatchAlert[]; news: InquiryAlert[]; due: number }

/** A call to make or a visit to go to. */
export interface Task {
  id: number; type: 'call' | 'visit'; due_date: string; due_time: string | null; note: string | null; user_id: number | null; user_name: string | null;
  land_id: number | null; land_code: string | null; town: string | null; location: string | null; buyer_id: number | null; buyer_name: string | null; inquiry_id: number | null;
  inquiry_name: string | null; inquiry_kind: Inquiry['kind'] | null; phone: string | null; done_at: string | null; done_by: number | null; result: string | null; created_at: string;
}
export interface Offer {
  id: number; land_id: number; land_code?: string; town?: string | null; buyer_id: number | null; buyer_name: string; amount: number; advance: number | null; advance_date: string | null;
  status: string; note: string | null; created_by_name?: string | null; created_at: string;
}
export interface Installment { id: number; deal_id: number; due_date: string; amount: number; paid_date: string | null }
export interface Deal {
  id: number; land_id: number; land_code: string; town: string | null; buyer_id: number | null; buyer_name: string; sale_date: string; final_price: number; commission: number | null;
  advance: number | null; notes: string | null; sold_by: number | null; sold_by_name: string | null; installments: Installment[];
}
export type DocKind = 'deed' | 'plan' | 'owner_id' | 'other';
export interface LandDocument { id: number; land_id: number; kind: DocKind; original_name: string | null; filename: string; uploaded_by_name: string | null; created_at: string; locked: boolean }
export interface StaffProgress { user_id: number; name: string; calls: number; visits: number; sales: number; target_calls: number; target_visits: number; target_sales: number }
export interface Report {
  sources: { source: string; lands: number; listed: number; sold: number; buyers: number; bought: number }[];
  months: { month: string; sales: number; value: number; commission: number }[];
  lands: { id: number; land_code: string; town: string | null; views: number; month: number; inquiries: number }[];
}

export interface Inquiry {
  id: number; kind: 'sell' | 'buy' | 'contact' | 'listing'; name: string; phone: string; email: string | null;
  area: string | null; perches: number | null; price: number | null; property_type: string | null;
  budget_max: number | null; land_code: string | null; message: string | null; status: string;
  converted_land_id: number | null; converted_buyer_id: number | null; converted_land_code?: string | null;
  created_at: string;
}

export interface TeamMember {
  id: number; name: string; username: string; role: Role; phone: string | null; active: number; is_super: number;
  created_at: string; visits: number; lands_added: number; picture?: string | null;
}

export type ListName = 'road' | 'property_type' | 'deed_type' | 'status' | 'selling_point';
export type Lists = Record<ListName, { id: number; value: string }[]>;

export interface Settings {
  company_name: string; tagline: string; phone: string; whatsapp: string; email: string; address: string; facebook: string;
}

export interface PublicLand {
  code: string; title: string; description: string; road: string | null; town: string | null; city: string | null;
  perches: number | null; price_per_perch: number | null; total_price: number | null; negotiable: boolean; property_type: string | null;
  deed_type: string | null; distance_km: number | null; selling_points: string[]; status: 'Available' | 'Under offer';
  photos: string[];
  checks: PublicCheck[];
  /** The middle of a square of about 1 km that holds the land, never the land itself. */
  area: { lat: number; lng: number } | null;
}

export interface Dashboard {
  byStatus: { status: string; n: number }[];
  byRoad: { road: string; n: number }[];
  totals: { lands: number; week: number; published: number; new_inquiries: number; buyers: number; visits_week: number; pipeline_value: number };
  perDay: { d: string; n: number }[];
  recent: Pick<Land, 'id' | 'land_code' | 'town' | 'location' | 'road_facing' | 'status' | 'total_price' | 'total_perches' | 'date_added'>[];
  visits: { id: number; visit_date: string; notes: string | null; user_name: string | null; land_id: number; land_code: string; town: string | null }[];
}

/** Something in the recycle bin. */
export interface BinItem { id: string; kind: 'land' | 'buyer' | 'sale'; label: string; note: string; by: string; at: number; until: number }
/** A phone or computer that is logged in now. */
export interface LoginRow { id: string; user_id: number; name: string; device: string; at: number | null; seen: number | null; here: boolean }
/** An automatic backup. */
export interface DayBackup { day: string; size: number; at: number }
