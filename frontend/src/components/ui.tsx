import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius } from "@/src/lib/theme";

export const AI_DISCLAIMER = "Borrador IA — el profesional debe revisar siempre.";

export function Card({ children, style, testID }: any) {
  return <View testID={testID} style={[styles.card, style]}>{children}</View>;
}

export function H1({ children, style }: any) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: any) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}
export function H3({ children, style }: any) {
  return <Text style={[styles.h3, style]}>{children}</Text>;
}
export function Body({ children, style, numberOfLines }: any) {
  return <Text numberOfLines={numberOfLines} style={[styles.body, style]}>{children}</Text>;
}
export function Muted({ children, style, numberOfLines }: any) {
  return <Text numberOfLines={numberOfLines} style={[styles.muted, style]}>{children}</Text>;
}

export function PrimaryButton({ title, onPress, disabled, loading, testID, icon, style }: any) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        style,
        disabled && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
      ]}
    >
      {loading ? <ActivityIndicator color="#fff" /> : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon ? <Ionicons name={icon} size={18} color="#fff" /> : null}
          <Text style={styles.btnText}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, testID, icon, style }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.btnSec, style, pressed && { opacity: 0.7 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {icon ? <Ionicons name={icon} size={16} color={colors.brand} /> : null}
        <Text style={styles.btnSecText}>{title}</Text>
      </View>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, testID }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ status, color }: { status: string; color?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: (color || colors.brandTertiary) + "30", borderColor: color || colors.brand }]}>
      <Text style={[styles.badgeText, { color: color || colors.brand }]}>{status}</Text>
    </View>
  );
}

export function PriorityBadge({ priority }: { priority?: string }) {
  if (!priority) return null;
  const map: Record<string, { c: string; bg: string; label: string }> = {
    alta: { c: colors.error, bg: "#FEE2E2", label: "IA: Alta" },
    media: { c: colors.warning, bg: "#FEF3C7", label: "IA: Media" },
    baja: { c: colors.success, bg: "#DCFCE7", label: "IA: Baja" },
  };
  const v = map[priority] || map.media;
  return (
    <View style={{ paddingVertical: 4, paddingHorizontal: 8, backgroundColor: v.bg, borderRadius: radius.pill }}>
      <Text style={{ color: v.c, fontSize: 11, fontWeight: "600" }}>{v.label}</Text>
    </View>
  );
}

export function AIDisclaimer() {
  return (
    <View style={styles.disclaimer}>
      <Ionicons name="warning-outline" size={14} color={colors.warning} />
      <Text style={styles.disclaimerText}>{AI_DISCLAIMER}</Text>
    </View>
  );
}

export function Loader() {
  return <View style={{ padding: spacing.xl, alignItems: "center" }}><ActivityIndicator color={colors.brand} /></View>;
}

export function ScreenHeader({ title, subtitle, right, testID }: any) {
  return (
    <View testID={testID} style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  h1: { fontSize: 26, fontWeight: "700", color: colors.onSurface, letterSpacing: -0.6, lineHeight: 32 },
  h2: { fontSize: 18, fontWeight: "700", color: colors.onSurface, letterSpacing: -0.3, lineHeight: 24 },
  h3: { fontSize: 15, fontWeight: "600", color: colors.onSurface, letterSpacing: -0.1, lineHeight: 20 },
  body: { fontSize: 14, color: colors.onSurface, lineHeight: 21 },
  muted: { fontSize: 13, color: colors.onSurfaceSecondary, lineHeight: 19 },
  btn: {
    backgroundColor: colors.brand,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    minHeight: 50,
    justifyContent: "center",
    shadowColor: colors.brand,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  btnText: { color: "#fff", fontWeight: "600", fontSize: 15, letterSpacing: 0.1 },
  btnSec: {
    paddingVertical: 11,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brand,
    backgroundColor: "transparent",
    alignItems: "center",
    minHeight: 42,
    justifyContent: "center",
  },
  btnSecText: { color: colors.brand, fontWeight: "600", fontSize: 13.5, letterSpacing: 0.1 },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chipActive: { backgroundColor: colors.surfaceInverse, borderColor: colors.surfaceInverse },
  chipText: { fontSize: 12.5, color: colors.onSurfaceSecondary, fontWeight: "500", letterSpacing: 0.1 },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 10.5, fontWeight: "600", letterSpacing: 0.2 },
  disclaimer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF3C7",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
  },
  disclaimerText: { fontSize: 11, color: colors.warning, flex: 1, lineHeight: 14 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  headerTitle: { fontSize: 22, fontWeight: "700", color: colors.onSurface, letterSpacing: -0.4, lineHeight: 28 },
  headerSubtitle: { fontSize: 12.5, color: colors.onSurfaceSecondary, marginTop: 2, letterSpacing: 0.1 },
});

export { colors, spacing, radius };
