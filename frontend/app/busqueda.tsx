import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H3, Body, Muted, PrimaryButton, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

export default function Busqueda() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[] | null>(null);
  const [summarizeText, setSummarizeText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [sumLoading, setSumLoading] = useState(false);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true);
    try { const r = await api.aiSearch(q); setResults(r.resultados || []); }
    finally { setLoading(false); }
  };

  const summarize = async () => {
    if (!summarizeText.trim()) return;
    setSumLoading(true);
    try { const r = await api.aiSummarizeNotes(summarizeText); setSummary(r.summary); }
    finally { setSumLoading(false); }
  };

  const goTo = (r: any) => {
    if (r.tipo === "lead") router.push(`/lead/${r.id}`);
    else if (r.tipo === "cliente") router.push(`/cliente/${r.id}`);
    else if (r.tipo === "expediente") router.push(`/expediente/${r.id}`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Asistente IA</Text>
        <View style={{ width: 26 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
          <H1 style={{ fontFamily: "Georgia" }}>Búsqueda semántica</H1>
          <Muted>Busque por lenguaje natural en clientes, leads, expedientes y notas.</Muted>
          <TextInput
            testID="ai-search-input"
            placeholder='Ej: "casos de impago con vista próxima"'
            placeholderTextColor={colors.onSurfaceTertiary}
            value={q}
            onChangeText={setQ}
            style={styles.input}
            onSubmitEditing={search}
          />
          <PrimaryButton testID="ai-search-button" title={loading ? "Buscando..." : "Buscar con IA"} icon="sparkles" onPress={search} loading={loading} />

          {results && results.map((r, i) => (
            <Pressable key={i} testID={`result-${i}`} onPress={() => goTo(r)} style={styles.resultCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={styles.typeBadge}><Text style={styles.typeBadgeText}>{r.tipo}</Text></View>
                <Muted style={{ fontFamily: "monospace", fontSize: 10 }}>{(r.id || "").slice(0, 8)}</Muted>
              </View>
              <Body style={{ marginTop: spacing.sm }}>{r.motivo}</Body>
            </Pressable>
          ))}
          {results && results.length === 0 && <Muted style={{ textAlign: "center" }}>Sin resultados.</Muted>}
          {results && <AIDisclaimer />}

          <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: spacing.lg }} />

          <H1 style={{ fontFamily: "Georgia" }}>Resumir notas</H1>
          <Muted>Pegue notas de reunión para obtener puntos clave y próximos pasos.</Muted>
          <TextInput
            testID="notes-input"
            placeholder="Pegue el texto a resumir..."
            placeholderTextColor={colors.onSurfaceTertiary}
            value={summarizeText}
            onChangeText={setSummarizeText}
            multiline
            style={[styles.input, { height: 120, textAlignVertical: "top" }]}
          />
          <PrimaryButton testID="summarize-button" title={sumLoading ? "Resumiendo..." : "Resumir con IA"} icon="sparkles" onPress={summarize} loading={sumLoading} />
          {summary ? (
            <Card style={{ backgroundColor: colors.brandTertiary }}>
              <Body>{summary}</Body>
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
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface },
  resultCard: { padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  typeBadge: { backgroundColor: colors.brandTertiary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  typeBadgeText: { color: colors.brand, fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
});
