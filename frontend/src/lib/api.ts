import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";

async function getToken(): Promise<string | null> {
  return (await storage.secureGet<string>("auth_token", "")) || null;
}

export async function apiFetch<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers as Record<string, string> || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}/api${path}`, { ...opts, headers });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const detail = (data && data.detail) || `Error ${res.status}`;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return data as T;
}

export const api = {
  // auth
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: any }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (data: any) =>
    apiFetch<{ token: string; user: any }>("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  me: () => apiFetch<any>("/auth/me"),
  users: () => apiFetch<any[]>("/users"),

  // dashboard
  dashboard: () => apiFetch<any>("/dashboard"),

  // leads
  listLeads: () => apiFetch<any[]>("/leads"),
  getLead: (id: string) => apiFetch<any>(`/leads/${id}`),
  createLead: (data: any) => apiFetch<any>("/leads", { method: "POST", body: JSON.stringify(data) }),
  updateLead: (id: string, data: any) => apiFetch<any>(`/leads/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteLead: (id: string) => apiFetch<any>(`/leads/${id}`, { method: "DELETE" }),
  convertLead: (id: string) => apiFetch<any>(`/leads/${id}/convert`, { method: "POST" }),

  // clients
  listClients: () => apiFetch<any[]>("/clients"),
  getClient: (id: string) => apiFetch<any>(`/clients/${id}`),
  createClient: (data: any) => apiFetch<any>("/clients", { method: "POST", body: JSON.stringify(data) }),
  updateClient: (id: string, data: any) => apiFetch<any>(`/clients/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  // cases
  listCases: () => apiFetch<any[]>("/cases"),
  getCase: (id: string) => apiFetch<any>(`/cases/${id}`),
  createCase: (data: any) => apiFetch<any>("/cases", { method: "POST", body: JSON.stringify(data) }),
  updateCase: (id: string, data: any) => apiFetch<any>(`/cases/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  // tasks
  listTasks: () => apiFetch<any[]>("/tasks"),
  createTask: (data: any) => apiFetch<any>("/tasks", { method: "POST", body: JSON.stringify(data) }),
  updateTask: (id: string, data: any) => apiFetch<any>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  // events
  listEvents: () => apiFetch<any[]>("/events"),
  createEvent: (data: any) => apiFetch<any>("/events", { method: "POST", body: JSON.stringify(data) }),

  // notes
  createNote: (data: any) => apiFetch<any>("/notes", { method: "POST", body: JSON.stringify(data) }),

  // documents
  listDocuments: () => apiFetch<any[]>("/documents"),
  getDocument: (id: string) => apiFetch<any>(`/documents/${id}`),
  createDocument: (data: any) => apiFetch<any>("/documents", { method: "POST", body: JSON.stringify(data) }),
  uploadDocument: (data: any) => apiFetch<any>("/documents/upload", { method: "POST", body: JSON.stringify(data) }),
  downloadDocument: (id: string) => apiFetch<any>(`/documents/${id}/download`),

  // v2
  caseTimeline: (id: string) => apiFetch<any>(`/cases/${id}/timeline`),
  metrics: () => apiFetch<any>("/metrics"),
  monthlyReport: (year: number, month: number) => apiFetch<any>(`/reports/monthly?year=${year}&month=${month}`),
  activityLog: (limit = 100) => apiFetch<any[]>(`/activity-log?limit=${limit}`),

  // messages
  listMessages: (client_id: string) => apiFetch<any[]>(`/messages/${client_id}`),
  createMessage: (data: any) => apiFetch<any>("/messages", { method: "POST", body: JSON.stringify(data) }),

  // AI
  aiClassifyLead: (id: string) => apiFetch<any>(`/ai/classify-lead/${id}`, { method: "POST" }),
  aiCaseSummary: (id: string) => apiFetch<any>(`/ai/case-summary/${id}`, { method: "POST" }),
  aiDraftEmail: (data: any) => apiFetch<any>("/ai/draft-email", { method: "POST", body: JSON.stringify(data) }),
  aiExtractDocument: (text: string) => apiFetch<any>("/ai/extract-document", { method: "POST", body: JSON.stringify({ text }) }),
  aiSummarizeNotes: (text: string) => apiFetch<any>("/ai/summarize-notes", { method: "POST", body: JSON.stringify({ text }) }),
  aiSearch: (query: string) => apiFetch<any>("/ai/search", { method: "POST", body: JSON.stringify({ query }) }),
};
