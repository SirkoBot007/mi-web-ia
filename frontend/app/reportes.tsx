import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H2, H3, Body, Muted, Loader, colors, spacing, radius } from "@/src/components/ui";

function MetricBox({ label, value, hint, accent }: any) {
  return (
    <View style={[styles.metric, accent && { borderColor: colors.brand, borderWidth: 1 }]}>
      <Text style={styles.metricValue}>{value ?? "—"}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      {hint ? <Text style={styles.metricHint}>{hint}</Text> : null}
    </View>
  );
}

export default function Reportes() {
  const router = useRouter();
  const [m, setM] = useState<any>(null);
  const [monthly, setMonthly] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const load = async () => {
    try {
      const [mm, rep] = await Promise.all([api.metrics(), api.monthlyReport(year, month)]);
      setM(mm); setMonthly(rep);
    } catch (e) { console.warn(e); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, [year, month]));

  const changeMonth = (delta: number) => {
    let y = year, mo = month + delta;
    if (mo < 1) { mo = 12; y -= 1; }
    if (mo > 12) { mo = 1; y += 1; }
    setYear(y); setMonth(mo);
  };

  if (loading || !m) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Reportes</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 60 }}>
        <H1 style={{ fontFamily: "Georgia" }}>Métricas del despacho</H1>

        <H3>Conversión</H3>
        <View style={styles.grid}>
          <MetricBox label="Tasa de conversión" value={`${m.tasa_conversion}%`} accent />
          <MetricBox label="Tiempo medio" value={m.tiempo_medio_conversion_dias != null ? `${m.tiempo_medio_conversion_dias}d` : "—"} hint="Lead → cliente" />
          <MetricBox label="Leads este mes" value={m.leads_mes} />
          <MetricBox label="Clientes ganados" value={m.leads_ganados} />
        </View>

        <H3 style={{ marginTop: spacing.md }}>Operativa</H3>
        <View style={styles.grid}>
          <MetricBox label="Expedientes activos" value={m.expedientes_activos} />
          <MetricBox label="Tareas vencidas" value={m.tareas_vencidas} />
          <MetricBox label="Próximas citas" value={m.proximas_citas} />
          <MetricBox label="Usos IA (mes)" value={m.usos_ia_mes} hint="GPT-5.2" />
        </View>

        <View style={[styles.monthRow]}>
          <Pressable testID="prev-month" onPress={() => changeMonth(-1)} style={styles.monthBtn}><Ionicons name="chevron-back" size={18} color={colors.onSurface} /></Pressable>
          <H3 style={{ flex: 1, textAlign: "center" }}>{MONTHS[month-1]} {year}</H3>
          <Pressable testID="next-month" onPress={() => changeMonth(1)} style={styles.monthBtn}><Ionicons name="chevron-forward" size={18} color={colors.onSurface} /></Pressable>
        </View>

        {monthly && (
          <Card>
            <H3>Resumen mensual</H3>
            <View style={{ marginTop: spacing.sm, gap: 8 }}>
              <ReportRow label="Nuevos leads" value={monthly.nuevos_leads} />
              <ReportRow label="Clientes ganados" value={monthly.clientes_ganados} />
              <ReportRow label="Tasa de conversión" value={`${monthly.tasa_conversion}%`} />
              <ReportRow label="Expedientes abiertos" value={monthly.expedientes_abiertos} />
              <ReportRow label="Expedientes cerrados" value={monthly.expedientes_cerrados} />
              <ReportRow label="Documentos subidos" value={monthly.documentos_subidos} />
              <ReportRow label="Usos de funciones IA" value={monthly.usos_ia} />
              <ReportRow label="Mensajes intercambiados" value={monthly.mensajes_intercambiados} />
            </View>
          </Card>
        )}

        <H3 style={{ marginTop: spacing.md }}>Actividad reciente</H3>
        {(m.actividad_reciente || []).slice(0, 8).map((a: any) => (
          <View key={a.id} style={styles.actRow}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand, marginTop: 7 }} />
            <View style={{ flex: 1 }}>
              <Body>{a.detail || a.action}</Body>
              <Muted style={{ fontSize: 11 }}>{a.user_name} · {new Date(a.created_at).toLocaleString("es-ES")}</Muted>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function ReportRow({ label, value }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
      <Body>{label}</Body>
      <Body style={{ fontWeight: "700" }}>{value}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  metric: { flexBasis: "48%", flexGrow: 1, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  metricValue: { fontSize: 22, fontWeight: "700", color: colors.onSurface, letterSpacing: -0.4 },
  metricLabel: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  metricHint: { fontSize: 10, color: colors.onSurfaceTertiary, marginTop: 1 },
  monthRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: spacing.md },
  monthBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  actRow: { flexDirection: "row", gap: 8, padding: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
});
