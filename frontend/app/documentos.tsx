import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { api } from "@/src/lib/api";
import { Card, H1, H3, Body, Muted, Loader, PrimaryButton, SecondaryButton, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

const ACCEPTED = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];

async function fileToBase64(uri: string): Promise<string> {
  // Web path: fetch + FileReader
  if (Platform.OS === "web") {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const r = reader.result as string;
        resolve(r.split(",")[1] || "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  // Native: read via fetch (Expo handles file://)
  const res = await fetch(uri);
  const blob = await res.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const r = reader.result as string;
      resolve(r.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function Documentos() {
  const router = useRouter();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [extractText, setExtractText] = useState("");
  const [extracted, setExtracted] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const load = async () => {
    try { setDocs(await api.listDocuments()); } catch (e) { console.warn(e); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const onUpload = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ACCEPTED,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploading(true);
      setUploadStatus(`Subiendo ${asset.name}...`);
      const b64 = await fileToBase64(asset.uri);
      setUploadStatus("Extrayendo datos con IA...");
      await api.uploadDocument({
        name: asset.name,
        mime: asset.mimeType || "application/octet-stream",
        content_b64: b64,
        category: "subido",
      });
      setUploadStatus("");
      await load();
    } catch (e: any) {
      setUploadStatus(`Error: ${e.message || e}`);
      setTimeout(() => setUploadStatus(""), 4000);
    } finally {
      setUploading(false);
    }
  };

  const extract = async () => {
    if (!extractText.trim()) return;
    setAiLoading(true);
    try { setExtracted(await api.aiExtractDocument(extractText)); } finally { setAiLoading(false); }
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
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 80 }}>
          <H1 style={{ fontFamily: "Georgia" }}>Documentos</H1>

          <Card style={{ backgroundColor: colors.brandTertiary, borderColor: colors.brand }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="cloud-upload" size={20} color={colors.brand} />
              <H3 style={{ color: colors.brand }}>Subir documento</H3>
            </View>
            <Muted style={{ marginTop: spacing.sm }}>Solo PDF o DOCX (validados por contenido, no por extensión). Máximo 6 MB. La IA extraerá datos al subir.</Muted>
            <PrimaryButton testID="upload-button" title={uploading ? "Procesando..." : "Seleccionar archivo"} icon="document-attach" onPress={onUpload} loading={uploading} style={{ marginTop: spacing.md, backgroundColor: colors.brand }} />
            {uploadStatus ? <Muted style={{ marginTop: spacing.sm }}>{uploadStatus}</Muted> : null}
          </Card>

          <Card style={{ backgroundColor: "#FFFBEB", borderColor: colors.brandSecondary }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="sparkles" size={18} color={colors.brandSecondary} />
              <H3>Extraer datos de texto pegado</H3>
            </View>
            <Muted style={{ marginTop: spacing.sm }}>Si solo tienes el texto, pégalo aquí.</Muted>
            <TextInput
              testID="extract-text-input"
              placeholder="Pegue aquí el texto..."
              placeholderTextColor={colors.onSurfaceTertiary}
              value={extractText} onChangeText={setExtractText}
              multiline style={[styles.input, { height: 90, marginTop: spacing.sm }]}
            />
            <SecondaryButton testID="extract-button" title={aiLoading ? "Extrayendo..." : "Extraer datos"} icon="sparkles" onPress={extract} style={{ marginTop: spacing.sm }} />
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
          {docs.map((d) => {
            const ex = d.extraction_status;
            const exMeta: any = ex === "ok" ? { c: colors.success, l: "Extraído ✓" } :
              ex === "partial" ? { c: colors.warning, l: "Parcial ⚠" } :
              ex === "empty" ? { c: colors.onSurfaceTertiary, l: "Sin texto" } :
              ex === "failed" ? { c: colors.error, l: "Sin extracción" } : null;
            return (
            <View key={d.id} style={styles.docCard}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Ionicons name="document-text" size={22} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: "600" }}>{d.name}</Body>
                  <Muted style={{ fontSize: 11 }}>
                    {d.category} · {d.uploaded_by} · {new Date(d.uploaded_at).toLocaleDateString("es-ES")}
                    {d.file_size ? ` · ${Math.round(d.file_size/1024)} KB` : ""}
                  </Muted>
                </View>
                {exMeta && (
                  <View style={[styles.statusBadge, { backgroundColor: exMeta.c + "20", borderColor: exMeta.c }]}>
                    <Text style={[styles.statusText, { color: exMeta.c }]}>{exMeta.l}</Text>
                  </View>
                )}
              </View>
              {d.extracted_data && (
                <View style={styles.extractedBlock}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name="sparkles" size={12} color={colors.brandSecondary} />
                    <Text style={{ fontSize: 11, fontWeight: "600", color: colors.brandSecondary }}>Datos sugeridos por IA</Text>
                  </View>
                  {(d.extracted_data.nombres||[]).length > 0 && <Muted style={{ fontSize: 11, marginTop: 4 }}>👤 {d.extracted_data.nombres.join(", ")}</Muted>}
                  {(d.extracted_data.fechas||[]).length > 0 && <Muted style={{ fontSize: 11 }}>📅 {d.extracted_data.fechas.join(", ")}</Muted>}
                  {(d.extracted_data.entidades||[]).length > 0 && <Muted style={{ fontSize: 11 }}>🏢 {d.extracted_data.entidades.join(", ")}</Muted>}
                  {(d.extracted_data.importes||[]).length > 0 && <Muted style={{ fontSize: 11 }}>💶 {d.extracted_data.importes.join(", ")}</Muted>}
                  <Text style={{ fontSize: 10, color: colors.warning, marginTop: 4 }}>⚠ Borrador IA — revisar siempre.</Text>
                </View>
              )}
              {d.extraction_error && !d.extracted_data && (
                <Muted style={{ fontSize: 11, marginTop: 6, color: colors.warning }}>ℹ {d.extraction_error}</Muted>
              )}
            </View>
          );})}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface, textAlignVertical: "top" },
  docCard: { padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  extractedBlock: { marginTop: spacing.sm, padding: spacing.sm, backgroundColor: "#FFFBEB", borderRadius: radius.sm, borderLeftWidth: 3, borderLeftColor: colors.brandSecondary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  statusText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.3 },
});

