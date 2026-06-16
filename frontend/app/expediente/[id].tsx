import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H2, H3, Body, Muted, Loader, PrimaryButton, SecondaryButton, AIDisclaimer, colors, spacing, radius } from "@/src/components/ui";

export default function ExpedienteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"resumen" | "cronologia" | "docs">("resumen");
  const [aiLoading, setAiLoading] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [emailModal, setEmailModal] = useState(false);
  const [emailPurpose, setEmailPurpose] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  const load = async () => {
    try {
      const [detail, timeline] = await Promise.all([api.getCase(id!), api.caseTimeline(id!).catch(() => null)]);
      detail.full_timeline = timeline?.events || [];
      setC(detail);
    } catch (e) { console.warn(e); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, [id]));

  const summarize = async () => {
    setAiLoading(true);
    try { await api.aiCaseSummary(id!); await load(); }
    finally { setAiLoading(false); }
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    await api.createNote({ content: noteText, case_id: id });
    setNoteText("");
    load();
  };

  const draftEmail = async () => {
    if (!emailPurpose.trim()) return;
    setEmailLoading(true);
    try {
      const r = await api.aiDraftEmail({ purpose: emailPurpose, client_name: c?.client?.name, context: c?.description, tone: "formal" });
      setEmailDraft(r.draft);
    } finally { setEmailLoading(false); }
  };

  if (loading || !c) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Expediente</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}>
        <View>
          <Muted style={{ fontFamily: "monospace" }}>{c.code}</Muted>
          <H1 style={{ marginTop: 4, fontFamily: "Georgia" }}>{c.title}</H1>
          <Muted>{c.client?.name} · {c.matter_type}</Muted>
        </View>

        <View style={styles.tabs}>
          {[
            { k: "resumen", l: "Resumen IA" },
            { k: "cronologia", l: "Cronología" },
            { k: "docs", l: "Documentos" },
          ].map((t) => (
            <Pressable key={t.k} testID={`tab-${t.k}`} onPress={() => setTab(t.k as any)} style={[styles.tab, tab === t.k && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t.k && { color: "#fff" }]}>{t.l}</Text>
            </Pressable>
          ))}
        </View>

        {tab === "resumen" && (
          <>
            <Card style={{ backgroundColor: colors.brandTertiary, borderColor: colors.brand }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="sparkles" size={18} color={colors.brand} />
                <H3 style={{ color: colors.brand }}>Resumen del expediente (IA)</H3>
              </View>
              {c.ai_summary ? (
                <>
                  <Body style={{ marginTop: spacing.sm, color: colors.onSurface }}>{c.ai_summary}</Body>
                </>
              ) : (
                <Muted style={{ marginTop: spacing.sm }}>Aún no se ha generado un resumen.</Muted>
              )}
              <SecondaryButton testID="ai-summary-button" title={aiLoading ? "Generando..." : "Generar resumen IA"} icon="sparkles" onPress={summarize} style={{ marginTop: spacing.md, backgroundColor: colors.surface }} />
            </Card>

            <Card>
              <H3>Descripción</H3>
              <Body style={{ marginTop: spacing.sm }}>{c.description}</Body>
              <Muted style={{ marginTop: spacing.sm }}>Estado: {c.status} · Próxima fecha: {c.next_deadline || "—"}</Muted>
            </Card>

            <Card>
              <H3>Notas internas</H3>
              {(c.notes || []).map((n: any) => (
                <View key={n.id} style={styles.note}>
                  <Body>{n.content}</Body>
                  <Muted style={{ fontSize: 11, marginTop: 4 }}>{n.author_name} · {new Date(n.created_at).toLocaleDateString("es-ES")}</Muted>
                </View>
              ))}
              <View style={{ flexDirection: "row", gap: 8, marginTop: spacing.md }}>
                <TextInput testID="note-input" placeholder="Añadir nota..." placeholderTextColor={colors.onSurfaceTertiary} value={noteText} onChangeText={setNoteText} style={styles.input} />
                <Pressable testID="add-note-button" onPress={addNote} style={styles.sendBtn}><Ionicons name="add" size={20} color="#fff" /></Pressable>
              </View>
            </Card>
          </>
        )}

        {tab === "cronologia" && (
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="time-outline" size={18} color={colors.brand} />
              <H3>Cronología del expediente</H3>
            </View>
            <Muted style={{ marginTop: 4 }}>Trazabilidad completa: estado, notas, documentos, tareas, mensajes.</Muted>
            <View style={{ marginTop: spacing.md }}>
              {((c.full_timeline as any[]) || []).map((t: any, i: number) => (
                <View key={i} style={{ flexDirection: "row", gap: 10, marginTop: spacing.sm }}>
                  <View style={{ alignItems: "center", width: 24 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: typeColor(t.type), marginTop: 6 }} />
                    {i < (c.full_timeline?.length || 0) - 1 && <View style={{ width: 1, flex: 1, backgroundColor: colors.divider, marginTop: 2 }} />}
                  </View>
                  <View style={{ flex: 1, paddingBottom: spacing.sm }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={[styles.typeChip, { backgroundColor: typeColor(t.type) + "20", color: typeColor(t.type) }]}>{t.type}</Text>
                      <Muted style={{ fontSize: 10 }}>{t.at ? new Date(t.at).toLocaleString("es-ES") : ""}</Muted>
                    </View>
                    <Body style={{ marginTop: 2 }}>{t.detail}</Body>
                    {t.by && t.by !== "—" ? <Muted style={{ fontSize: 11 }}>{t.by}</Muted> : null}
                  </View>
                </View>
              ))}
              {(!c.full_timeline || c.full_timeline.length === 0) && <Muted>Sin actividad registrada.</Muted>}
            </View>
            <View style={{ marginTop: spacing.lg }}>
              <H3>Tareas ({(c.tasks || []).length})</H3>
              {(c.tasks || []).map((t: any) => (
                <View key={t.id} style={styles.itemRow}>
                  <Ionicons name={t.completed ? "checkmark-circle" : "ellipse-outline"} size={18} color={t.completed ? colors.success : colors.brand} />
                  <View style={{ flex: 1 }}>
                    <Body>{t.title}</Body>
                    <Muted style={{ fontSize: 11 }}>Vence {t.due_date || "—"} · {t.priority}</Muted>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        )}

        {tab === "docs" && (
          <Card>
            <H3>Documentos asociados</H3>
            {(c.documents || []).map((d: any) => (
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
        )}
      </ScrollView>

      <Pressable testID="draft-email-fab" onPress={() => setEmailModal(true)} style={styles.fab}>
        <Ionicons name="mail" size={20} color="#fff" />
        <Text style={{ color: "#fff", fontWeight: "600", marginLeft: 6 }}>Redactar Email IA</Text>
      </Pressable>

      <Modal visible={emailModal} animationType="slide" transparent onRequestClose={() => setEmailModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md }}>
              <H2>Redactar Email IA</H2>
              <Pressable onPress={() => setEmailModal(false)}><Ionicons name="close" size={24} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <Muted>Cliente: {c.client?.name}</Muted>
              <TextInput testID="email-purpose-input" placeholder="¿Para qué es el email? (ej: Recordar audiencia)" placeholderTextColor={colors.onSurfaceTertiary} value={emailPurpose} onChangeText={setEmailPurpose} style={[styles.input, { height: 80, marginTop: spacing.sm }]} multiline />
              <PrimaryButton testID="generate-email-button" title={emailLoading ? "Generando..." : "Generar borrador"} icon="sparkles" onPress={draftEmail} loading={emailLoading} style={{ marginTop: spacing.md }} />
              {emailDraft ? (
                <View style={{ marginTop: spacing.md, padding: spacing.md, backgroundColor: colors.brandTertiary, borderRadius: radius.md }}>
                  <Body>{emailDraft}</Body>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  tabs: { flexDirection: "row", backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border },
  tab: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.brand },
  tabText: { fontSize: 12, fontWeight: "600", color: colors.onSurfaceSecondary },
  note: { padding: spacing.sm, backgroundColor: colors.surfaceTertiary, borderRadius: radius.md, marginTop: spacing.sm },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm },
  fab: { position: "absolute", bottom: spacing.xl, right: spacing.lg, backgroundColor: colors.brand, paddingHorizontal: spacing.lg, paddingVertical: 14, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  modalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: colors.surface, padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "85%" },
  typeChip: { fontSize: 10, fontWeight: "700", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, textTransform: "uppercase", letterSpacing: 0.3, overflow: "hidden" },
});

function typeColor(t: string) {
  switch (t) {
    case "estado": return colors.brand;
    case "nota": return colors.info;
    case "documento": return colors.brandSecondary;
    case "tarea": return colors.success;
    case "cita": return colors.warning;
    case "mensaje": return colors.onSurfaceSecondary;
    default: return colors.onSurfaceTertiary;
  }
}
