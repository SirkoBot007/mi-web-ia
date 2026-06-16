import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/contexts/AuthContext";
import { ScreenHeader, H3, Muted, colors, spacing, radius } from "@/src/components/ui";
import { ROLES } from "@/src/lib/theme";

export default function Mas() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const items = [
    { icon: "calendar-outline", label: "Calendario", route: "/calendario", roles: ["admin","abogado","asistente"] },
    { icon: "document-text-outline", label: "Documentos", route: "/documentos", roles: ["admin","abogado","asistente"] },
    { icon: "search-outline", label: "Búsqueda IA", route: "/busqueda", roles: ["admin","abogado","asistente"] },
    { icon: "mail-outline", label: "Redactor de Emails IA", route: "/redactor", roles: ["admin","abogado","asistente"] },
    { icon: "bar-chart-outline", label: "Reportes", route: "/reportes", roles: ["admin","abogado"] },
    { icon: "shield-checkmark-outline", label: "Auditoría", route: "/auditoria", roles: ["admin"] },
    { icon: "settings-outline", label: "Ajustes", route: "/ajustes", roles: ["admin","abogado","asistente","cliente"] },
  ].filter(it => it.roles.includes(user?.role || ""));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <ScreenHeader title="Más" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: 40 }}>
        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user?.name?.[0]}</Text></View>
          <View style={{ flex: 1 }}>
            <H3>{user?.name}</H3>
            <Muted>{user?.email}</Muted>
            <View style={styles.roleBadge}><Text style={styles.roleText}>{ROLES[user?.role || ""] || user?.role}</Text></View>
          </View>
        </View>

        {items.map((it) => (
          <Pressable key={it.label} testID={`menu-${it.label}`} onPress={() => router.push(it.route as any)} style={styles.row}>
            <Ionicons name={it.icon as any} size={20} color={colors.brand} />
            <Text style={styles.rowText}>{it.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
          </Pressable>
        ))}

        <Pressable testID="logout-button" onPress={async () => { await logout(); router.replace("/login"); }} style={[styles.row, { marginTop: spacing.lg }]}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={[styles.rowText, { color: colors.error }]}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "700" },
  roleBadge: { backgroundColor: colors.brandTertiary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: "flex-start", marginTop: 4 },
  roleText: { fontSize: 11, color: colors.brand, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  rowText: { flex: 1, fontSize: 15, color: colors.onSurface, fontWeight: "500" },
});
