import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/contexts/AuthContext";
import { Card, H1, H2, H3, Body, Muted, Loader, colors, spacing, radius, PriorityBadge } from "@/src/components/ui";

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [d, mm] = await Promise.all([api.dashboard(), api.metrics().catch(() => null)]);
      setData({ ...d, _metrics: mm });
    }
    catch (e) { console.warn(e); } finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = () => { setRefreshing(true); load(); };

  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}><Loader /></SafeAreaView>;

  const m = data?.metrics || {};

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <ScrollView
        testID="dashboard-screen"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View style={styles.header}>
          <Muted>Buen día,</Muted>
          <H1 style={{ fontFamily: "Georgia" }}>{user?.name?.split(" ")[0] || "Abogado"}</H1>
          <Muted>{new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</Muted>
        </View>

        <View style={styles.metricsRow}>
          <MetricCard label="Leads activos" value={m.leads_activos ?? 0} icon="people" onPress={() => router.push("/(tabs)/leads")} />
          <MetricCard label="Clientes" value={m.clientes ?? 0} icon="briefcase" onPress={() => router.push("/(tabs)/clientes")} />
        </View>
        <View style={styles.metricsRow}>
          <MetricCard label="Expedientes" value={m.expedientes_activos ?? 0} icon="folder-open" onPress={() => router.push("/(tabs)/expedientes")} />
          <MetricCard label="Total leads" value={m.leads_total ?? 0} icon="trending-up" onPress={() => router.push("/(tabs)/leads")} />
        </View>

        {data?._metrics && (
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: spacing.md }}>
              <Ionicons name="stats-chart" size={16} color={colors.brand} />
              <H2>Conversión</H2>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={[styles.metric, { flex: 1, backgroundColor: colors.brand }]}>
                <Text style={{ color: "#fff", fontSize: 26, fontWeight: "700", letterSpacing: -0.5 }}>{data._metrics.tasa_conversion}%</Text>
                <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12 }}>Tasa conversión</Text>
              </View>
              <View style={[styles.metric, { flex: 1 }]}>
                <Text style={styles.metricValue}>{data._metrics.tiempo_medio_conversion_dias ?? "—"}{data._metrics.tiempo_medio_conversion_dias != null ? "d" : ""}</Text>
                <Text style={styles.metricLabel}>Tiempo medio</Text>
              </View>
              <View style={[styles.metric, { flex: 1 }]}>
                <Text style={[styles.metricValue, data._metrics.tareas_vencidas > 0 && { color: colors.error }]}>{data._metrics.tareas_vencidas}</Text>
                <Text style={styles.metricLabel}>Tareas vencidas</Text>
              </View>
            </View>
          </View>
        )}

        {data?.leads_prioridad_alta?.length > 0 && (
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: spacing.md }}>
              <Ionicons name="sparkles" size={16} color={colors.brandSecondary} />
              <H2>Leads de alta prioridad</H2>
            </View>
            {data.leads_prioridad_alta.map((l: any) => (
              <Pressable key={l.id} onPress={() => router.push(`/lead/${l.id}`)} style={[styles.row, { backgroundColor: "#FFFBEB", borderLeftWidth: 3, borderLeftColor: colors.brandSecondary }]}>
                <View style={{ flex: 1 }}>
                  <H3>{l.name}</H3>
                  <Muted numberOfLines={2}>{l.ai_priority_reason || "Clasificado por IA"}</Muted>
                </View>
                <PriorityBadge priority={l.ai_priority} />
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
          <H2>Tareas pendientes</H2>
          {(data?.tareas_pendientes || []).length === 0 ? (
            <Muted style={{ marginTop: spacing.sm }}>No tienes tareas pendientes.</Muted>
          ) : (
            (data.tareas_pendientes).map((t: any) => (
              <View key={t.id} style={styles.row}>
                <Ionicons name="ellipse-outline" size={18} color={t.priority === "alta" ? colors.error : colors.brand} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Body>{t.title}</Body>
                  <Muted>Vence: {t.due_date || "—"} · {t.priority}</Muted>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
          <H2>Próximas citas</H2>
          {(data?.proximas_citas || []).length === 0 ? (
            <Muted style={{ marginTop: spacing.sm }}>No hay citas próximas.</Muted>
          ) : (
            data.proximas_citas.map((e: any) => (
              <View key={e.id} style={styles.row}>
                <Ionicons name="calendar-outline" size={18} color={colors.brand} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Body>{e.title}</Body>
                  <Muted>{new Date(e.datetime).toLocaleString("es-ES")} · {e.location || "—"}</Muted>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
          <H2>Documentos recientes</H2>
          {(data?.documentos_recientes || []).map((d: any) => (
            <View key={d.id} style={styles.row}>
              <Ionicons name="document-text-outline" size={18} color={colors.onSurfaceSecondary} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Body>{d.name}</Body>
                <Muted>{d.category} · {new Date(d.uploaded_at).toLocaleDateString("es-ES")}</Muted>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MetricCard({ label, value, icon, onPress }: any) {
  return (
    <Pressable testID={`metric-${label}`} onPress={onPress} style={styles.metric}>
      <Ionicons name={icon} size={20} color={colors.brand} />
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  metricsRow: { flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, marginTop: spacing.md },
  metric: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, shadowColor: "#0F172A", shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  metricValue: { fontSize: 26, fontWeight: "700", color: colors.onSurface, marginTop: 10, letterSpacing: -0.5 },
  metricLabel: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2, letterSpacing: 0.1 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md, marginTop: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
