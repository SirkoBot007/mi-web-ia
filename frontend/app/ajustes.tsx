import React from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/contexts/AuthContext";
import { Card, H1, H3, Body, Muted, colors, spacing, radius } from "@/src/components/ui";
import { ROLES } from "@/src/lib/theme";

export default function Ajustes() {
  const router = useRouter();
  const { user } = useAuth();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Ajustes</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
        <H1 style={{ fontFamily: "Georgia" }}>Ajustes</H1>
        <Card>
          <H3>Mi cuenta</H3>
          <Muted style={{ marginTop: spacing.sm }}>{user?.name}</Muted>
          <Muted style={{ marginTop: 2 }}>{user?.email}</Muted>
          <Muted style={{ marginTop: 2 }}>Rol: {ROLES[user?.role || ""] || user?.role}</Muted>
        </Card>

        <Card>
          <H3>Inteligencia Artificial</H3>
          <Body style={{ marginTop: spacing.sm }}>Modelo: GPT-5.2 (OpenAI)</Body>
          <Muted style={{ marginTop: spacing.sm }}>Recordatorio: La IA proporciona borradores y sugerencias. El profesional siempre debe revisar el contenido generado. Ningún resultado de IA constituye asesoramiento jurídico definitivo.</Muted>
        </Card>

        <Card>
          <H3>Cuentas de demostración</H3>
          <Muted style={{ marginTop: spacing.sm }}>admin@legalflow.es / Admin123!</Muted>
          <Muted>abogado@legalflow.es / Abogado123!</Muted>
          <Muted>asistente@legalflow.es / Asistente123!</Muted>
          <Muted>cliente@legalflow.es / Cliente123!</Muted>
        </Card>

        <Card>
          <H3>Acerca de</H3>
          <Muted style={{ marginTop: spacing.sm }}>LegalFlow AI CRM v1.0 — MVP</Muted>
          <Muted>CRM jurídico con IA para despachos boutique.</Muted>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
});
