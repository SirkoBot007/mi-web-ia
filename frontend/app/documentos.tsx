import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H3, Body, Muted, Loader, PrimaryButton, SecondaryButton, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

export default function Documentos() {
  const router = useRouter();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [extractText, setExtractText] = useState("");
  const [extracted, setExtracted] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useFocusEffect(useCallback(() => {
    (async () => { try { setDocs(await api.listDocuments()); } catch (e) { console.warn(e); } finally { setLoading(false); } })();
  }, []));

  const extract = async () => {
    if (!extractText.trim()) return;
    setAiLoading(true);
    try { setExtracted(await api.aiExtractDocument(extractText)); }
    finally { setAiLoading(false); }
  };

  if (loading) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Documentos</Text>
        <View style={{ width: 26 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
          <H1 style={{ fontFamily: "Georgia" }}>Documentos</H1>

          <Card style={{ backgroundColor: "#FFFBEB", borderColor: colors.brandSecondary }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="sparkles" size={18} color={colors.brandSecondary} />
              <H3>Extracción de datos con IA</H3>
            </View>
            <Muted style={{ marginTop: spacing.sm }}>Pegue el contenido del documento para extraer datos relevantes.</Muted>
            <TextInput
              testID="extract-text-input"
              placeholder="Pegue aquí el texto del documento..."
              placeholderTextColor={colors.onSurfaceTertiary}
              value={extractText}
              onChangeText={setExtractText}
              multiline
              style={[styles.input, { height: 100, marginTop: spacing.sm }]}
            />
            <SecondaryButton testID="extract-button" title={aiLoading ? "Extrayendo..." : "Extraer datos"} icon="sparkles" onPress={extract} style={{ marginTop: spacing.sm, backgroundColor: colors.surface }} />
            {extracted && (
              <View style={{ marginTop: spacing.md }}>
                <Body>📋 Nombres: {(extracted.nombres || []).join(", ") || "—"}</Body>
                <Body>📅 Fechas: {(extracted.fechas || []).join(", ") || "—"}</Body>
                <Body>🏢 Entidades: {(extracted.entidades || []).join(", ") || "—"}</Body>
                <Body>💶 Importes: {(extracted.importes || []).join(", ") || "—"}</Body>
                <Body>🔖 Referencias: {(extracted.referencias || []).join(", ") || "—"}</Body>
                <AIDisclaimer />
              </View>
            )}
          </Card>

          <H3>Repositorio ({docs.length})</H3>
          {docs.map((d) => (
            <Pressable key={d.id} style={styles.row}>
              <Ionicons name="document-text-outline" size={20} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <Body>{d.name}</Body>
                <Muted style={{ fontSize: 11 }}>{d.category} · {new Date(d.uploaded_at).toLocaleDateString("es-ES")} · {d.uploaded_by}</Muted>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface, textAlignVertical: "top" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
});
