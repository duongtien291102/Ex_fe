export interface HealthStatus {
  status: string;
  ai_configured: boolean;
  ai_provider: string;
  ai_model: string;
  r2_configured?: boolean;
}

export interface AttachmentItem {
  id: number;
  quote_id: number | null;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  source_type: string;
  uploaded_by: string;
  created_at: string;
  download_url?: string | null;
}

export type UserRole = 'admin' | 'staff';

export interface UserInfo {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface AuditLogItem {
  id: number;
  quote_id: number | null;
  user_id: number | null;
  username: string;
  action: string;
  detail: string;
  created_at: string;
}

export interface PriceItem {
  id: number;
  code: string;
  name: string;
  spec: string;
  brand: string;
  category: string;
  unit: string;
  unit_price: number;
  aliases: string;
  updated_at: string;
}

export interface PriceItemPayload {
  code: string;
  name: string;
  spec: string;
  brand: string;
  category: string;
  unit: string;
  unit_price: number;
  aliases: string;
}

export interface ExcelSheetInfo {
  name: string;
  row_count: number;
  col_count: number;
  preview_headers: string[];
}

export interface ExcelInspectResponse {
  filename: string;
  sheets: ExcelSheetInfo[];
}

export interface MatchSuggestion {
  price_item_id: number;
  code: string;
  name: string;
  spec: string;
  brand: string;
  unit: string;
  unit_price: number;
  score: number;
}

export type MatchStatus = 'exact' | 'suggested' | 'unmatched';
export type SourceType = 'message' | 'schematic' | 'document';
export type ReviewStatus = 'draft' | 'approved' | 'needs_fix';

export interface PricingConfigInfo {
  mc_per_kg: number;
  mc_fitting_per_kg: number;
  tc_per_kg: number;
  tc_cover_per_kg: number;
  tc_fitting_per_kg: number;
  vt_per_kg: number;
  hot_dip_galv_multiplier: number;
  inox_multiplier: number;
  default_length_mm: number;
  steel_density: number;
  sender_contact_name: string;
  sender_phone: string;
}

export interface DraftQuoteItem {
  sheet_name: string;
  price_item_id: number | null;
  item_code: string;
  raw_text: string;
  name: string;
  spec: string;
  brand: string;
  unit: string;
  quantity: number;
  unit_price: number;
  vat_rate?: number | null;
  line_total: number;
  match_status: MatchStatus;
  match_score: number;
  note: string;
  suggestions: MatchSuggestion[];
}

export interface QuoteSummaryNumbers {
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  vat_percent: number;
  vat8_amount?: number;
  vat10_amount?: number;
  vat_amount: number;
  total_amount: number;
}

export interface ParseResponse {
  mode: 'ai' | 'fallback';
  provider: string;
  warning: string | null;
  detected_sheets: string[];
  items: DraftQuoteItem[];
  summary: QuoteSummaryNumbers;
}

export interface QuoteCreatePayload {
  title: string;
  customer_name: string;
  customer_contact: string;
  source_type: SourceType;
  raw_input: string;
  notes: string;
  discount_percent: number;
  vat_percent: number;
  items: DraftQuoteItem[];
}

export interface QuoteUpdatePayload extends QuoteCreatePayload {
  review_status?: ReviewStatus;
  review_note?: string;
}

export interface QuoteListItem {
  id: number;
  quote_code: string;
  title: string;
  customer_name: string;
  source_type: SourceType | string;
  review_status: ReviewStatus | string;
  review_note: string;
  created_by_name: string;
  sheet_count: number;
  total_amount: number;
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface QuoteDetail {
  id: number;
  quote_code: string;
  title: string;
  customer_name: string;
  customer_contact: string;
  source_type: SourceType;
  raw_input: string;
  notes: string;
  discount_percent: number;
  vat_percent: number;
  subtotal: number;
  discount_amount: number;
  vat_amount: number;
  total_amount: number;
  review_status: ReviewStatus;
  review_note: string;
  created_by_name: string;
  updated_by_name: string;
  reviewed_by_name: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  sheets: string[];
  items: Array<{
    id: number;
    line_order: number;
    sheet_name: string;
    price_item_id: number | null;
    item_code: string;
    raw_text: string;
    name: string;
    spec: string;
    brand: string;
    unit: string;
    quantity: number;
    unit_price: number;
    vat_rate?: number;
    line_total: number;
    match_status: MatchStatus;
    match_score: number;
    note: string;
  }>;
}
