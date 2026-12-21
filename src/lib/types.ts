// Shared data shapes used by the server and the React screens.

export type Role = 'admin' | 'office' | 'field';

export interface SessionUser { id: number; name: string; username: string; role: Role; /** Sees the owner of each land. A super admin has the role "admin". */ super: boolean }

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
}

export interface Photo {
  id: number; land_id: number; visit_id: number | null; kind: 'property' | 'deed'; filename: string;
  original_name: string | null; show_public: number; is_cover: number; uploaded_by: number | null;
  uploaded_by_name?: string | null; created_at: string;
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

export interface LandDetail extends LandRow { photos: Photo[]; visits: Visit[]; activity: Activity[] }

export interface Buyer {
  id: number; name: string; phone: string | null; email: string | null;
  budget_min: number | null; budget_max: number | null; perches_min: number | null; perches_max: number | null;
  property_types: string | null; areas: string | null; max_distance_km: number | null; must_have: string | null;
  status: string; source: string | null; notes: string | null; created_by: number | null;
  created_at: string; updated_at: string; created_by_name?: string | null; match_count?: number | null;
}

export interface MatchResult { pct: number; reasons: string[]; misses: string[] }

/** A buyer and a land that fit each other. */
export interface MatchAlert {
  id: number; pct: number; created_at: string; buyer_id: number; buyer_name: string; buyer_phone: string | null;
  land_id: number; land_code: string; town: string | null; location: string | null; total_price: number | null; total_perches: number | null;
}
export interface Alerts { inquiries: number; seen: number; items: MatchAlert[] }

export interface Inquiry {
  id: number; kind: 'sell' | 'buy' | 'contact' | 'listing'; name: string; phone: string; email: string | null;
  area: string | null; perches: number | null; price: number | null; property_type: string | null;
  budget_max: number | null; land_code: string | null; message: string | null; status: string;
  converted_land_id: number | null; converted_buyer_id: number | null; converted_land_code?: string | null;
  created_at: string;
}

export interface TeamMember {
  id: number; name: string; username: string; role: Role; phone: string | null; active: number; is_super: number;
  created_at: string; visits: number; lands_added: number;
}

export type ListName = 'road' | 'property_type' | 'deed_type' | 'status' | 'selling_point';
export type Lists = Record<ListName, { id: number; value: string }[]>;

export interface Settings {
  company_name: string; tagline: string; phone: string; whatsapp: string; email: string; address: string; facebook: string;
}

export interface PublicLand {
  code: string; title: string; description: string; road: string | null; town: string | null; city: string | null;
  perches: number | null; price_per_perch: number | null; total_price: number | null; property_type: string | null;
  deed_type: string | null; distance_km: number | null; selling_points: string[]; status: 'Available' | 'Under offer';
  photos: string[];
}

export interface Dashboard {
  byStatus: { status: string; n: number }[];
  byRoad: { road: string; n: number }[];
  totals: { lands: number; week: number; published: number; new_inquiries: number; buyers: number; visits_week: number; pipeline_value: number };
  perDay: { d: string; n: number }[];
  recent: Pick<Land, 'id' | 'land_code' | 'town' | 'location' | 'road_facing' | 'status' | 'total_price' | 'total_perches' | 'date_added'>[];
  visits: { id: number; visit_date: string; notes: string | null; user_name: string | null; land_id: number; land_code: string; town: string | null }[];
}
