import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { PIPELINE_STAGES } from "@/src/lib/theme";
import { Card, H1, H2, H3, Body, Muted, Loader, PrimaryButton, SecondaryButton, PriorityBadge, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [lead, setLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [converting, setConverting] = useState(false);

  const load = async () => {
    try { setLead(await api.getLead(id!)); }
    catch (e) { console.warn(e); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, [id]));

  const classify = async () => {
    setAiLoading(true);
    try { await api.aiClassifyLead(id!); await load(); }
    finally { setAiLoading(false); }
  };

  const convert = async () => {
    setConverting(true);
    try {
      await api.convertLead(id!);
      router.replace("/(tabs)/clientes");
    } finally { setConverting(false); }
  };

  const setStatus = async (status: string) => {
    await api.updateLead(id!, { status }); load();
  };

  if (loading || !lead) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable testID="back-button" onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Lead</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120, gap: spacing.md }}>
        <View style={[styles.profile, { alignItems: "center" }]}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{lead.name?.[0]}</Text></View>
          <H1 style={{ marginTop: spacing.md, textAlign: "center" }}>{lead.name}</H1>
          <Muted style={{ textAlign: "center" }}>{lead.matter_type || "—"}</Muted>
          <View style={{ marginTop: spacing.sm }}><PriorityBadge priority={lead.ai_priority} /></View>
        </View>

        <Card style={{ backgroundColor: "#FFFBEB", borderColor: colors.brandSecondary }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="sparkles" size={18} color={colors.brandSecondary} />
            <H3>Clasificación IA</H3>
          </View>
          {lead.ai_priority ? (
            <>
              <Body style={{ marginTop: spacing.sm }}>Prioridad: <Text style={{ fontWeight: "700" }}>{lead.ai_priority}</Text></Body>
              <Muted style={{ marginTop: 4 }}>{lead.ai_priority_reason}</Muted>
              <AIDisclaimer />
            </>
          ) : <Muted style={{ marginTop: spacing.sm }}>Aún no clasificado.</Muted>}
          <SecondaryButton testID="ai-classify-button" title={aiLoading ? "Analizando..." : "Reclasificar con IA"} icon="sparkles" onPress={classify} style={{ marginTop: spacing.md }} />
        </Card>

        <Card>
          <H3>Contacto</H3>
          <Muted style={{ marginTop: spacing.sm }}>📧 {lead.email || "—"}</Muted>
          <Muted style={{ marginTop: 4 }}>📱 {lead.phone || "—"}</Muted>
          <Muted style={{ marginTop: 4 }}>🌐 Fuente: {lead.source}</Muted>
        </Card>

        <Card>
          <H3>Descripción</H3>
          <Body style={{ marginTop: spacing.sm }}>{lead.description || "Sin descripción."}</Body>
          {lead.notes ? <Muted style={{ marginTop: spacing.sm }}>📝 {lead.notes}</Muted> : null}
        </Card>

        <Card>
          <H3>Estado del pipeline</H3>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {PIPELINE_STAGES.map((s) => (
                <Pressable key={s.key} testID={`stage-${s.key}`} onPress={() => setStatus(s.key)} style={[styles.stage, lead.status === s.key && styles.stageActive]}>
                  <Text style={[styles.stageText, lead.status === s.key && { color: "#fff" }]}>{s.label}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </Card>

        <Card>
          <H3>Historial</H3>
          {(lead.history || []).map((h: any, i: number) => (
            <View key={i} style={{ marginTop: spacing.sm, flexDirection: "row", gap: 8 }}>
              <View style={styles.dot} />
              <View style={{ flex: 1 }}>
                <Body>{h.action}</Body>
                <Muted style={{ fontSize: 11 }}>{new Date(h.at).toLocaleString("es-ES")} · {h.by}</Muted>
              </View>
            </View>
          ))}
        </Card>
      </ScrollView>

      <View style={styles.stickyFooter}>
        <PrimaryButton testID="convert-lead-button" title={converting ? "Convirtiendo..." : "Convertir a Cliente"} icon="checkmark-circle" onPress={convert} loading={converting} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600", color: colors.onSurface },
  profile: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "700" },
  stage: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  stageActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  stageText: { fontSize: 12, color: colors.onSurfaceSecondary, fontWeight: "500" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand, marginTop: 6 },
  stickyFooter: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, padding: spacing.lg, paddingBottom: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border },
});
