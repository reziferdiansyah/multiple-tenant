export type TenantSummary = {
  id: number;
  name: string;
  slug: string;
  status: "active" | "suspended";
  roles: string[];
};

export type Me = {
  user: { id: number; name: string; email: string; is_super_admin: boolean };
  tenants: TenantSummary[];
};

export type TenantContextData = {
  tenant: { id: number; name: string; slug: string; status: string; timezone: string; currency: string };
  modules: { slug: string; name: string; icon: string | null }[];
  permissions: string[];
  roles: string[];
};

export type RoleRef = { id: number; name: string; slug: string };

export type Member = {
  id: number;
  status: "active" | "inactive";
  joined_at: string | null;
  user: { id: number; name: string; email: string; last_login_at: string | null };
  roles: RoleRef[];
};

export type Role = RoleRef & {
  is_system: boolean;
  is_owner: boolean;
  members_count?: number;
  permissions?: string[];
};

export type PermissionGroup = {
  slug: string;
  name: string;
  permissions: { slug: string; name: string }[];
};

export type AdminTenant = {
  id: number;
  name: string;
  slug: string;
  business_type: string | null;
  status: "active" | "suspended";
  timezone: string;
  currency: string;
  members_count?: number;
  domains?: TenantDomain[];
  created_at: string;
};

export type TenantDomain = { id: number; domain: string; is_primary: boolean; status: string };

export type TenantModuleState = {
  slug: string;
  name: string;
  description: string | null;
  is_core: boolean;
  is_enabled: boolean;
};

export type TenantApiKey = {
  id: number;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

// --- M2: Website (CMS & SEO) ---

export type Media = {
  id: number;
  url: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  alt_text: string | null;
  is_image: boolean;
  disk: "public" | "private";
  created_at: string;
};

export type SeoMetadata = {
  meta_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  robots: string | null;
  og_title: string | null;
  og_description: string | null;
  og_media_id: number | null;
  og_image?: Media | null;
  twitter_card: string | null;
  twitter_title: string | null;
  twitter_description: string | null;
  twitter_media_id: number | null;
  twitter_image?: Media | null;
  focus_keyword: string | null;
  schema_type: string | null;
  schema_json: Record<string, unknown> | null;
};

export type PublishStatus = "draft" | "published";

export type Service = {
  id: number;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  image_media_id: number | null;
  image?: Media | null;
  price: string | null;
  price_label: string | null;
  status: PublishStatus;
  sort_order: number;
  seo?: SeoMetadata | null;
  updated_at: string;
};

export type OpeningDay = { open: boolean; from?: string | null; to?: string | null };

export type CompanyProfile = {
  company_name: string;
  tagline: string | null;
  description: string | null;
  logo_media_id: number | null;
  logo: Media | null;
  favicon_media_id: number | null;
  favicon: Media | null;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  address: string | null;
  social_links: Record<string, string>;
  operating_hours: Record<string, OpeningDay>;
  google_maps_url: string | null;
  latitude: number | null;
  longitude: number | null;
  legal_info: Record<string, string>;
  updated_at?: string;
};

export type SeoSettings = {
  site_name: string | null;
  default_title: string | null;
  title_separator: string;
  default_description: string | null;
  default_og_media_id: number | null;
  default_og_image: Media | null;
  default_robots: string;
  canonical_base_url: string | null;
  twitter_card: string;
  twitter_site: string | null;
  organization_name: string | null;
  organization_logo_media_id: number | null;
  organization_logo: Media | null;
  social_profiles: Record<string, string>;
};

export type SeoPage = { key: string; name: string; path: string; is_customized: boolean; meta_title: string | null };

export type Category = { id: number; name: string; slug: string; sort_order: number; items_count?: number };

export type GalleryItem = { media: Media; caption: string | null };

export type Portfolio = {
  id: number;
  title: string;
  slug: string;
  category_id: number | null;
  category?: { id: number; name: string } | null;
  summary: string | null;
  description: string | null;
  client_name: string | null;
  location: string | null;
  completed_at: string | null;
  cover_media_id: number | null;
  cover?: Media | null;
  gallery?: GalleryItem[];
  gallery_count?: number;
  is_featured: boolean;
  status: PublishStatus;
  sort_order: number;
  seo?: SeoMetadata | null;
  updated_at: string;
};

export type ArticleDisplayStatus = "draft" | "scheduled" | "published";

export type Article = {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content?: string | null;
  category_id: number | null;
  category?: { id: number; name: string } | null;
  tags?: string[];
  cover_media_id: number | null;
  cover?: Media | null;
  status: PublishStatus;
  display_status: ArticleDisplayStatus;
  published_at: string | null;
  reading_minutes: number;
  author?: { id: number; name: string } | null;
  seo?: SeoMetadata | null;
  updated_at: string;
};

export type SitemapEntry = { path: string; loc: string | null; lastmod: string | null; type: "page" | "service" | "portfolio" | "article" };

// M4 — Customer & Penjualan

export type LeadSource = { id: number; name: string; slug: string; is_active: boolean; sort_order: number; customers_count?: number };

export type CustomerStatus = "lead" | "prospect" | "customer" | "inactive";
export type ContactChannel = "whatsapp" | "phone" | "email" | "walk_in" | "other";

export type Customer = {
  id: number;
  customer_number: string;
  name: string;
  company_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  status: CustomerStatus;
  lead_source_id: number | null;
  lead_source?: { id: number; name: string } | null;
  lead_source_detail: string | null;
  contact_channel: ContactChannel | null;
  notes: string | null;
  converted_at: string | null;
  created_at: string;
  deleted: boolean;
  quotations_count?: number;
  projects_count?: number;
  quotations?: Quotation[];
  projects?: Project[];
};

export type QuotationStatus = "draft" | "sent" | "approved" | "rejected";
export type QuotationDisplayStatus = QuotationStatus | "expired";
export type DiscountType = "amount" | "percent";

export type QuotationItem = { id?: number; description: string; quantity: string; unit: string | null; unit_price: string; subtotal: string };

export type Quotation = {
  id: number;
  quotation_number: string;
  title: string;
  customer_id: number;
  customer?: Pick<Customer, "id" | "customer_number" | "name" | "company_name" | "phone" | "whatsapp" | "email" | "address">;
  quotation_date: string;
  valid_until: string | null;
  status: QuotationStatus;
  display_status: QuotationDisplayStatus;
  subtotal: string;
  discount_type: DiscountType;
  discount_value: string;
  discount_amount: string;
  tax_rate: string | null;
  tax_amount: string;
  total: string;
  notes: string | null;
  terms: string | null;
  sent_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  created_at: string;
  items?: QuotationItem[];
  project?: { id: number; project_number: string; name: string } | null;
};

export type ProjectStatus = "draft" | "approved" | "in_progress" | "on_hold" | "completed" | "cancelled";

export type Project = {
  id: number;
  project_number: string;
  name: string;
  description: string | null;
  location: string | null;
  customer_id: number;
  customer?: Pick<Customer, "id" | "customer_number" | "name">;
  quotation_id: number | null;
  quotation?: { id: number; quotation_number: string; total: string } | null;
  start_date: string | null;
  target_end_date: string | null;
  actual_end_date: string | null;
  status: ProjectStatus;
  contract_value: string;
  notes: string | null;
  created_at: string;
};
