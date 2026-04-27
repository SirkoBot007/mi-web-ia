/**
 * Shared CRM constants — single source of truth for status values, colors, labels.
 * Import from here instead of re-declaring in each page component.
 */

// ── Lead statuses ──────────────────────────────────────────────────────────────
export const LEAD_STATUSES = ["new", "contacted", "qualified", "negotiating", "won", "lost"] as const;
export type LeadStatus = typeof LEAD_STATUSES[number];

export const LEAD_STATUS_STYLES: Record<LeadStatus, string> = {
  new: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  contacted: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  qualified: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  negotiating: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  won: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  lost: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

// Chart colors for lead status (used in Dashboard charts)
export const STATUS_COLORS: Record<string, string> = {
  new: "#3B82F6", contacted: "#F59E0B", qualified: "#10B981",
  negotiating: "#8B5CF6", won: "#059669", lost: "#EF4444",
};

// ── Property statuses ──────────────────────────────────────────────────────────
export const PROPERTY_STATUSES = ["available", "under_offer", "sold", "off_market"] as const;
export type PropertyStatus = typeof PROPERTY_STATUSES[number];

export const PROPERTY_STATUS_STYLES: Record<PropertyStatus, string> = {
  available: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  under_offer: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  sold: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  off_market: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
};

// ── Activity types ─────────────────────────────────────────────────────────────
export const ACTIVITY_TYPES = ["call", "email", "meeting", "note", "sms", "whatsapp"] as const;
export type ActivityType = typeof ACTIVITY_TYPES[number];

export const ACTIVITY_ICONS: Record<ActivityType | string, string> = {
  call: "📞",
  email: "📧",
  meeting: "🤝",
  note: "📝",
  sms: "💬",
  whatsapp: "💬",
};

// ── User roles ─────────────────────────────────────────────────────────────────
export const USER_ROLES = ["admin", "manager", "agent"] as const;
export type UserRole = typeof USER_ROLES[number];

// ── Currency ───────────────────────────────────────────────────────────────────
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", SGD: "S$", AED: "د.إ",
  INR: "₹", JPY: "¥", CNY: "¥", AUD: "A$", CAD: "C$",
};

export function getCurrencySymbol(): string {
  try {
    const ws = JSON.parse(localStorage.getItem("crm_workspace_settings") || "{}");
    return CURRENCY_SYMBOLS[ws.currency] || "$";
  } catch {
    return "$";
  }
}

// ── Utility ────────────────────────────────────────────────────────────────────
export function toTitleCase(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
