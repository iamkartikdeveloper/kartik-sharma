export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'user' | 'admin' | 'owner';

export interface Profile {
  id: string;
  email?: string | null;
  display_name: string;
  username: string;
  bio: string | null;
  avatar_url: string | null;
  role: UserRole;
  skills: string[];
  is_verified?: boolean;
  verified_at?: string | null;
  verification_badge?: string | null;
  social_links: {
    youtube?: string;
    github?: string;
    linkedin?: string;
    twitter?: string;
    email?: string;
    website?: string;
  };
  created_at?: string;
  updated_at: string;
}

export interface AdminUser {
  id: string;
  user_id: string;
  role: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  created_at: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Tutorial {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  content: string;
  youtube_url: string | null;
  thumbnail_url: string | null;
  category_id: string | null;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';
  prerequisites: string[];
  reading_time: number;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  is_featured: boolean;
  is_verified?: boolean;
  verification_badge?: string | null;
  status: 'draft' | 'published' | 'scheduled' | 'archived';
  published_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  category?: Category | null;
  tags?: Tag[];
  code_snippets?: CodeSnippet[];
  resources?: TutorialResource[];
  feedback_stats?: {
    helpful_count: number;
    total_count: number;
  };
}

export interface CodeSnippet {
  id: string;
  tutorial_id: string;
  title: string | null;
  language: string;
  code: string;
  explanation: string | null;
  sort_order: number;
  created_at: string;
}

export interface TutorialResource {
  id: string;
  tutorial_id: string;
  title: string;
  file_url: string;
  resource_type: 'zip' | 'pdf' | 'github' | 'link' | 'other';
  created_at: string;
}

export type OrderStatus = 'PENDING' | 'VERIFYING' | 'SUCCESS' | 'FAILED' | 'REJECTED' | 'REFUNDED';
export type PaymentMethodType = 'razorpay' | 'cashfree' | 'upi' | 'bank_transfer';
export type PricingType = 'free' | 'paid';

export interface ProjectVersion {
  id: string;
  project_id: string;
  version_name: string;
  version_number: string;
  version_type: 'MOD' | 'Original' | 'Beta' | 'Older' | string;
  file_size: string;
  architecture: 'Universal' | 'ARM64' | 'ARM' | 'x86' | 'Other' | string;
  root_requirement: 'Non-Root' | 'Root' | 'Both' | 'Not Applicable' | string;
  pricing_type?: PricingType;
  price?: number;
  downloads_enabled?: boolean;
  download_url: string;
  file_path?: string | null;
  changelog?: string | null;
  release_date?: string | null;
  is_latest: boolean;
  status: 'draft' | 'published';
  display_order: number;
  created_at?: string;
}

export interface ProjectImage {
  id: string;
  project_id: string;
  image_url: string;
  image_type?: string;
  caption?: string | null;
  display_order: number;
  created_at?: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  short_description?: string | null;
  content: string | null;
  package_name?: string | null;
  publisher?: string | null;
  category?: string | null;
  platform?: string | null;
  app_size?: string | null;
  latest_version?: string | null;
  release_date?: string | null;
  pricing_type?: PricingType;
  price?: number;
  is_mod?: boolean;
  downloads_enabled?: boolean;
  total_downloads?: number;
  mod_info?: string | null;
  whats_new?: string | null;
  icon_url?: string | null;
  banner_url?: string | null;
  thumbnail_url: string | null;
  screenshots?: string[] | null;
  technologies: string[];
  github_url: string | null;
  demo_url: string | null;
  original_url?: string | null;
  is_featured: boolean;
  status: 'draft' | 'published' | 'archived';
  display_order?: number;
  created_at: string;
  updated_at: string;
  versions?: ProjectVersion[];
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  user_email?: string | null;
  user_name?: string | null;
  project_id: string;
  version_id: string;
  original_price: number;
  final_amount: number;
  currency: string;
  payment_method: PaymentMethodType;
  status: OrderStatus;
  gateway_order_id?: string | null;
  gateway_payment_id?: string | null;
  utr_number?: string | null;
  payment_proof_note?: string | null;
  admin_notes?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
  project?: Partial<Project>;
  version?: Partial<ProjectVersion>;
}

export interface Payment {
  id: string;
  order_id: string;
  user_id: string;
  amount: number;
  currency: string;
  method: PaymentMethodType;
  transaction_id?: string | null;
  utr_number?: string | null;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export interface UserPurchase {
  id: string;
  user_id: string;
  project_id: string;
  version_id: string;
  order_id?: string | null;
  amount_paid: number;
  status: 'active' | 'revoked' | 'refunded';
  created_at: string;
  project?: Partial<Project>;
  version?: Partial<ProjectVersion>;
  order?: Partial<Order>;
}

export interface PaymentSettings {
  id: string;
  currency: string;
  gateway_enabled: boolean;
  gateway_provider: 'razorpay' | 'cashfree';
  razorpay_key_id?: string | null;
  has_razorpay_secret?: boolean;
  has_webhook_secret?: boolean;
  upi_enabled: boolean;
  upi_id?: string | null;
  upi_payee_name?: string | null;
  upi_qr_url?: string | null;
  bank_enabled: boolean;
  bank_account_holder?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_ifsc?: string | null;
  bank_branch?: string | null;
  updated_at?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied' | 'archived';
  created_at: string;
}

export interface Comment {
  id: string;
  tutorial_id: string;
  author_name: string;
  author_email: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected' | 'spam';
  created_at: string;
}

export interface TutorialFeedback {
  id: string;
  tutorial_id: string;
  is_helpful: boolean;
  created_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: 'active' | 'unsubscribed';
  created_at: string;
}

export interface TutorialView {
  id: string;
  tutorial_id: string;
  viewed_at: string;
}

export interface WebsiteSettings {
  id: string;
  setting_key: string;
  setting_value: {
    title?: string;
    tagline?: string;
    hero_heading?: string;
    hero_subheading?: string;
    announcement_banner?: string;
    youtube_subscribers?: string;
    total_views?: string;
    footer_text?: string;
    hero_background_image?: string;
    hero_background_opacity?: number;
    [key: string]: any;
  };
  updated_at: string;
}

export interface SearchResult {
  tutorials: Tutorial[];
  projects: Project[];
  total: number;
}
