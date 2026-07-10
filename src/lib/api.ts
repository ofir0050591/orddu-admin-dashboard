import { supabase } from "./supabase";

const BASE = import.meta.env.VITE_API_BASE_URL as string;

function qs(params: Record<string, unknown>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      p.set(k, String(v));
    }
  }
  return p.toString();
}

async function adminFetch(path: string, options?: RequestInit): Promise<unknown> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? ""}`,
      ...(options?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export type DashboardStats = {
  pending_verifications: number;
  open_reports: number;
  active_bookings: number;
  total_users: number;
  total_walkers: number;
  suspended_accounts: number;
};

export type WalkerVerification = {
  user_id: string;
  verification_status: string;
  id_document_url: string | null;
  selfie_url: string | null;
  verification_submitted_at: string | null;
  verification_rejection_reason: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type UserRow = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  avatar_url: string | null;
  is_suspended: boolean;
  created_at: string;
  deleted_at: string | null;
  role: string;
  verification_status: string | null;
};

export type UserDetail = UserRow & {
  recent_bookings: BookingRow[];
  strike_count: number;
  device_count: number;
};

export type BookingRow = {
  id: string;
  status: string;
  scheduled_start: string;
  duration_min: number;
  created_at: string;
  service_type?: string;
};

export type ReportRow = {
  id: string;
  event_type: string;
  booking_id: string;
  reporter_id: string;
  reporter_name: string;
  created_at: string;
  resolved_at: string | null;
  outcome: string | null;
};

export type SystemConfigRow = {
  key: string;
  value: unknown;
  description: string | null;
  value_type: string | null;
  updated_at: string;
};

export type SupportThread = {
  id: string;
  user_id: string;
  subject: string | null;
  status: "OPEN" | "PENDING" | "RESOLVED" | "CLOSED";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  assigned_admin_id: string | null;
  booking_id: string | null;
  user_unread_count: number;
  admin_unread_count: number;
  last_message_at: string | null;
  last_message_preview: string | null;
  created_at: string;
  closed_at: string | null;
};

export type SupportMessage = {
  id: string;
  thread_id: string;
  sender_id: string | null;
  sender_role: "USER" | "ADMIN" | "SYSTEM";
  body: string | null;
  image_path: string | null;
  read_at: string | null;
  created_at: string;
};

export type AuditLogRow = {
  id: string;
  admin_id: string | null;
  action_type: string;
  target_entity: string | null;
  target_id: string | null;
  before: unknown;
  after: unknown;
  note: string | null;
  ip: string | null;
  created_at: string;
};

export type PaginatedResponse<T> = {
  data: T[];
  total: number;
  page: number;
  page_size: number;
};

export type BookingListRow = {
  id: string;
  status: string;
  service_type: string | null;
  scheduled_start: string;
  duration_min: number;
  client_id: string;
  walker_id: string;
  client_name: string | null;
  walker_name: string | null;
};

export type BookingsListResponse = {
  bookings: BookingListRow[];
  total: number;
  page: number;
  page_size: number;
};

export const adminApi = {
  getDashboard: () => adminFetch("/api/admin/dashboard") as Promise<DashboardStats>,

  getVerificationQueue: (status?: string) =>
    adminFetch(`/api/admin/walkers/verification-queue${status ? `?status=${status}` : ""}`) as Promise<WalkerVerification[]>,

  verifyWalker: (body: { walker_id: string; action: "APPROVE" | "REJECT"; reason?: string }) =>
    adminFetch("/api/admin/walkers/verify", { method: "POST", body: JSON.stringify(body) }),

  getUsers: (params: { q?: string; role?: string; suspended?: boolean; page?: number; page_size?: number }) =>
    adminFetch(`/api/admin/users?${qs(params)}`) as Promise<PaginatedResponse<UserRow>>,

  getUserDetail: (id: string) =>
    adminFetch(`/api/admin/users/${id}`) as Promise<UserDetail>,

  suspendUser: (body: { user_id: string; action: "SUSPEND" | "REINSTATE"; reason: string }) =>
    adminFetch("/api/admin/users/suspend", { method: "POST", body: JSON.stringify(body) }),

  getReports: (params: { status?: string; page?: number; page_size?: number }) =>
    adminFetch(`/api/admin/reports?${qs(params)}`) as Promise<PaginatedResponse<ReportRow>>,

  resolveReport: (body: {
    report_id: string;
    outcome: string;
    note: string;
    partial_refund_pct?: number;
  }) =>
    adminFetch("/api/admin/reports/resolve", { method: "POST", body: JSON.stringify(body) }),

  getSystemConfig: () =>
    adminFetch("/api/admin/system-config") as Promise<SystemConfigRow[]>,

  updateSystemConfig: (body: { key: string; value: unknown }) =>
    adminFetch("/api/admin/system-config/update", { method: "POST", body: JSON.stringify(body) }),

  replySupport: (b: { thread_id: string; body: string }) =>
    adminFetch("/api/admin/support/reply", { method: "POST", body: JSON.stringify(b) }),

  assignSupport: (b: { thread_id: string; admin_id: string | null }) =>
    adminFetch("/api/admin/support/assign", { method: "POST", body: JSON.stringify(b) }),

  setSupportStatus: (b: { thread_id: string; status: string }) =>
    adminFetch("/api/admin/support/status", { method: "POST", body: JSON.stringify(b) }),

  getAuditLog: (params: {
    page?: number;
    page_size?: number;
    admin_id?: string;
    action_type?: string;
    from_date?: string;
    to_date?: string;
    format?: string;
  }) =>
    adminFetch(`/api/admin/audit-log?${qs(params)}`) as Promise<PaginatedResponse<AuditLogRow>>,

  adminOverrideBooking: (b: {
    booking_id: string;
    action: "FORCE_CANCEL" | "FORCE_COMPLETE";
    reason: string;
  }) =>
    adminFetch("/api/public/bookings/admin-override", { method: "POST", body: JSON.stringify(b) }),

  adminForceReschedule: (b: {
    booking_id: string;
    new_scheduled_start: string;
    new_duration_min: number;
    reason: string;
  }) =>
    adminFetch("/api/public/bookings/admin-force-reschedule", { method: "POST", body: JSON.stringify(b) }),

  getBookings: (params: { status?: string; q?: string; page?: number; page_size?: number }) =>
    adminFetch(`/api/admin/bookings?${qs(params)}`) as Promise<BookingsListResponse>,
};
