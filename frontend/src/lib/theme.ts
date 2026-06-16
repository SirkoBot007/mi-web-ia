export const colors = {
  surface: "#FFFFFF",
  onSurface: "#0F172A",
  surfaceSecondary: "#F8FAFC",
  onSurfaceSecondary: "#334155",
  surfaceTertiary: "#F1F5F9",
  onSurfaceTertiary: "#475569",
  surfaceInverse: "#0F172A",
  onSurfaceInverse: "#FFFFFF",
  brand: "#1E3A8A",
  brandPrimary: "#1E3A8A",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#C1A68D",
  onBrandSecondary: "#4A3B2C",
  brandTertiary: "#E0E7FF",
  onBrandTertiary: "#1E3A8A",
  success: "#15803D",
  warning: "#B45309",
  error: "#B91C1C",
  info: "#3B82F6",
  border: "#E2E8F0",
  borderStrong: "#94A3B8",
  divider: "#F1F5F9",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

export const fonts = {
  display: "CormorantGaramond-SemiBold",
  displayRegular: "CormorantGaramond-Regular",
  body: "Geist-Regular",
  bodyMedium: "Geist-Medium",
  bodySemi: "Geist-SemiBold",
};

export const PIPELINE_STAGES = [
  { key: "nuevo", label: "Nuevo" },
  { key: "contactado", label: "Contactado" },
  { key: "consulta_agendada", label: "Consulta agendada" },
  { key: "propuesta_enviada", label: "Propuesta enviada" },
  { key: "cliente_ganado", label: "Cliente ganado" },
  { key: "cerrado_perdido", label: "Cerrado perdido" },
];

export const CASE_STATUSES = [
  { key: "en_progreso", label: "En progreso" },
  { key: "espera", label: "En espera" },
  { key: "cerrado", label: "Cerrado" },
];

export const ROLES: Record<string, string> = {
  admin: "Administrador",
  abogado: "Abogado",
  asistente: "Asistente",
  cliente: "Cliente",
};
