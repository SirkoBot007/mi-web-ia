import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, Body, Muted, PrimaryButton, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

export default function Redactor() {
  const router = useRouter();
  const [purpose, setPurpose] = useState("");
  const [clientName, setClientName] = useState("");
  const [tone, setTone] = useState("formal");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!purpose.trim()) return;
    setLoading(true);
    try { const r = await api.aiDraftEmail({ purpose, client_name: clientName, tone }); setDraft(r.draft); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Redactor IA</Text>
        <View style={{ width: 26 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
          <H1 style={{ fontFamily: "Georgia" }}>Redactar email jurídico</H1>
          <Muted>Genere borradores profesionales. Siempre revise antes de enviar.</Muted>
          <TextInput testID="purpose-input" placeholder="Propósito del email" placeholderTextColor={colors.onSurfaceTertiary} value={purpose} onChangeText={setPurpose} multiline style={[styles.input, { height: 90 }]} />
          <TextInput testID="client-name-input" placeholder="Nombre del cliente (opcional)" placeholderTextColor={colors.onSurfaceTertiary} value={clientName} onChangeText={setClientName} style={styles.input} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {["formal", "cordial", "directo"].map((t) => (
              <Pressable key={t} testID={`tone-${t}`} onPress={() => setTone(t)} style={[styles.chip, tone === t && styles.chipActive]}>
                <Text style={[styles.chipText, tone === t && { color: "#fff" }]}>{t}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton testID="generate-button" title={loading ? "Redactando..." : "Generar borrador IA"} icon="sparkles" onPress={generate} loading={loading} />
          {draft ? (
            <Card style={{ backgroundColor: colors.brandTertiary }}>
              <Body>{draft}</Body>
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface, textAlignVertical: "top" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: 12, color: colors.onSurfaceSecondary, fontWeight: "500", textTransform: "capitalize" },
});
