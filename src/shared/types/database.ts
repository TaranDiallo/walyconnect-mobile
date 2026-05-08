export type AccountType = "client" | "worker" | "admin";

export type ServiceRequestStatus =
  | "draft"
  | "searching"
  | "proposed"
  | "accepted"
  | "en_route"
  | "arrived"
  | "in_progress"
  | "worker_done"
  | "client_confirmed"
  | "closed"
  | "cancelled"
  | "disputed";

export type AssignmentStatus = "proposed" | "available" | "accepted" | "declined" | "expired" | "cancelled";

export type UrgencyLevel = "now" | "today" | "scheduled";

export type VerificationStatus = "pending" | "verified" | "rejected";

export type Profile = {
  id: string;
  user_id: string;
  full_name: string;
  account_type: AccountType;
  phone: string | null;
  city: string | null;
  email: string | null;
  avatar_url: string | null;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
};

export type ServiceCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  active: boolean;
  created_at: string;
};

export type WorkerProfile = {
  user_id: string;
  headline: string | null;
  bio: string | null;
  category_ids: string[];
  base_city: string | null;
  service_radius_km: number;
  min_price: number | null;
  is_available: boolean;
  verification_status: VerificationStatus;
  rating: number;
  completed_jobs: number;
  last_location: unknown | null;
  last_location_at: string | null;
  identity_document_url: string | null;
  payment_method: string | null;
  payment_number: string | null;
  services: string[];
  created_at: string;
  updated_at: string;
};

export type ServiceRequest = {
  id: string;
  client_id: string;
  category_id: string | null;
  title: string;
  description: string;
  address: string;
  city: string | null;
  urgency: UrgencyLevel;
  status: ServiceRequestStatus;
  assigned_worker_id: string | null;
  scheduled_for: string | null;
  estimated_price: number | null;
  final_price: number | null;
  client_validated_at: string | null;
  worker_validated_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type RequestAssignment = {
  id: string;
  request_id: string;
  worker_id: string;
  status: AssignmentStatus;
  proposed_at: string;
  responded_at: string | null;
};

export type MissionMessage = {
  id: string;
  request_id: string;
  sender_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
};

export type Review = {
  id: string;
  request_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  type: "mission" | "message" | "system";
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read: boolean;
  created_at: string;
};

// ── Wallet ────────────────────────────────────────────────────────────────────

export type WalletTransactionType = "earning" | "withdrawal" | "bonus" | "adjustment";
export type WalletTransactionStatus = "pending" | "completed" | "failed" | "cancelled";

export type WalletTransaction = {
  id: string;
  type: WalletTransactionType;
  amount_gnf: number;
  status: WalletTransactionStatus;
  label: string;
  reference: string | null;
  created_at: string;
};

export type WalletSummary = {
  balance_gnf: number;
  pending_gnf: number;
  transactions: WalletTransaction[];
};

// RPC return type for find_available_workers()
export type AvailableWorker = {
  worker_id: string;
  full_name: string;
  rating: number;
  completed_jobs: number;
  distance_m: number;
};
