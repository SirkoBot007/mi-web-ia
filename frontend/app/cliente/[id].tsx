import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H2, H3, Body, Muted, Loader, colors, spacing, radius } from "@/src/components/ui";

export default function ClienteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    (async () => { try { setC(await api.getClient(id!)); } catch (e) { console.warn(e); } finally { setLoading(false); } })();
  }, [id]));

  if (loading || !c) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Cliente</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{c.name?.[0]}</Text></View>
          <H1 style={{ marginTop: spacing.md, textAlign: "center" }}>{c.name}</H1>
          <Muted style={{ textAlign: "center" }}>{c.company || "—"}</Muted>
        </View>

        <Card>
          <H3>Información de contacto</H3>
          <Muted style={{ marginTop: spacing.sm }}>📧 {c.email || "—"}</Muted>
          <Muted style={{ marginTop: 4 }}>📱 {c.phone || "—"}</Muted>
          <Muted style={{ marginTop: 4 }}>📍 {c.address || "—"}</Muted>
          {c.has_portal_access && (
            <View style={styles.portalBadge}>
              <Ionicons name="globe" size={14} color={colors.success} />
              <Text style={{ color: colors.success, fontSize: 12, fontWeight: "600" }}>Acceso al portal activo</Text>
            </View>
          )}
        </Card>

        <Card>
          <H3>Expedientes activos ({c.cases?.length || 0})</H3>
          {(c.cases || []).map((cs: any) => (
            <Pressable key={cs.id} testID={`case-link-${cs.id}`} onPress={() => router.push(`/expediente/${cs.id}`)} style={styles.itemRow}>
              <Ionicons name="folder-open-outline" size={18} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <Body>{cs.title}</Body>
                <Muted style={{ fontSize: 11 }}>{cs.code} · {cs.status}</Muted>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceTertiary} />
            </Pressable>
          ))}
          {(!c.cases || c.cases.length === 0) && <Muted style={{ marginTop: spacing.sm }}>Sin expedientes.</Muted>}
        </Card>

        <Card>
          <H3>Documentos ({c.documents?.length || 0})</H3>
          {(c.documents || []).slice(0, 5).map((d: any) => (
            <View key={d.id} style={styles.itemRow}>
              <Ionicons name="document-text-outline" size={18} color={colors.onSurfaceSecondary} />
              <View style={{ flex: 1 }}>
                <Body>{d.name}</Body>
                <Muted style={{ fontSize: 11 }}>{d.category}</Muted>
              </View>
            </View>
          ))}
          {(!c.documents || c.documents.length === 0) && <Muted style={{ marginTop: spacing.sm }}>Sin documentos.</Muted>}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  profile: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceInverse, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "700" },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm },
  portalBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing.sm, backgroundColor: "#DCFCE7", paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, alignSelf: "flex-start" },
});
