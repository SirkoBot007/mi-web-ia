import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/contexts/AuthContext";
import { H1, H3, Body, Muted, Loader, colors, spacing, radius } from "@/src/components/ui";

const ACTION_LABELS: Record<string, { label: string; icon: any; color: string }> = {
  login: { label: "Inicio de sesión", icon: "log-in", color: colors.info },
  lead_create: { label: "Lead creado", icon: "person-add", color: colors.brand },
  lead_delete: { label: "Lead eliminado", icon: "trash", color: colors.error },
  lead_convert: { label: "Lead convertido", icon: "checkmark-circle", color: colors.success },
  case_create: { label: "Expediente abierto", icon: "folder-open", color: colors.brand },
  case_update: { label: "Expediente actualizado", icon: "create", color: colors.info },
  document_upload: { label: "Documento subido", icon: "cloud-upload", color: colors.brand },
  message_send: { label: "Mensaje enviado", icon: "mail", color: colors.info },
  ai_case_summary: { label: "IA: resumen", icon: "sparkles", color: colors.brandSecondary },
  ai_classify_lead: { label: "IA: clasificación", icon: "sparkles", color: colors.brandSecondary },
};

export default function Auditoria() {
  const router = useRouter();
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try { setRows(await api.activityLog(200)); }
    catch (e) { console.warn(e); }
    finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  if (user?.role !== "admin") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
          <Text style={styles.topTitle}>Auditoría</Text>
          <View style={{ width: 26 }} />
        </View>
        <View style={{ padding: spacing.xl, alignItems: "center" }}>
          <Ionicons name="lock-closed-outline" size={48} color={colors.onSurfaceTertiary} />
          <Muted style={{ marginTop: spacing.md }}>Solo administradores.</Muted>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Auditoría</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <H1 style={{ fontFamily: "Georgia" }}>Registro de actividad</H1>
        <Muted style={{ marginBottom: spacing.md }}>Acciones recientes del sistema. {rows.length} entradas.</Muted>

        {rows.map((r) => {
          const meta = ACTION_LABELS[r.action] || { label: r.action, icon: "document", color: colors.onSurfaceTertiary };
          return (
            <View key={r.id} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: meta.color + "18" }]}>
                <Ionicons name={meta.icon} size={16} color={meta.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: "600" }}>{meta.label}</Body>
                {r.detail ? <Muted style={{ fontSize: 12 }}>{r.detail}</Muted> : null}
                <Muted style={{ fontSize: 11, marginTop: 2 }}>
                  {r.user_name} ({r.user_role}) · {new Date(r.created_at).toLocaleString("es-ES")}
                </Muted>
              </View>
            </View>
          );
        })}
        {rows.length === 0 && <Muted style={{ textAlign: "center", padding: spacing.xl }}>Sin actividad registrada.</Muted>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
