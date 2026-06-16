import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { useAuth } from "@/src/contexts/AuthContext";
import { Card, H1, H2, H3, Body, Muted, Loader, PrimaryButton, colors, spacing, radius } from "@/src/components/ui";

export default function Portal() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [cases, setCases] = useState<any[]>([]);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [clientId, setClientId] = useState<string | null>(null);

  const load = async () => {
    try {
      const cs = await api.listClients();
      const mine = cs.find((c) => c.email === user?.email);
      if (mine) {
        setClientId(mine.id);
        const detail = await api.getClient(mine.id);
        setCases(detail.cases || []);
        setDocs(detail.documents || []);
        const m = await api.listMessages(mine.id);
        setMsgs(m);
      }
    } catch (e) { console.warn(e); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const send = async () => {
    if (!text.trim() || !clientId) return;
    await api.createMessage({ content: text, client_id: clientId });
    setText("");
    const m = await api.listMessages(clientId);
    setMsgs(m);
  };

  if (loading) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <View>
          <Muted>Portal del cliente</Muted>
          <H2 style={{ fontFamily: "Georgia" }}>Bienvenido, {user?.name?.split(" ")[0]}</H2>
        </View>
        <Pressable testID="portal-logout" onPress={async () => { await logout(); router.replace("/login"); }}>
          <Ionicons name="log-out-outline" size={24} color={colors.onSurface} />
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }} keyboardVerticalOffset={80}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}>
          {/* Hero summary */}
          <View style={styles.hero}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="shield-checkmark" size={18} color={colors.brandSecondary} />
              <Text style={styles.heroLabel}>SU DESPACHO</Text>
            </View>
            <Text style={styles.heroTitle}>LegalFlow</Text>
            <Text style={styles.heroSub}>
              {cases.length === 0 ? "Aún no tiene expedientes activos." :
                cases.length === 1 ? "1 asunto en curso" : `${cases.length} asuntos en curso`}
            </Text>
            <View style={{ flexDirection: "row", gap: spacing.lg, marginTop: spacing.md }}>
              <View><Text style={styles.heroStat}>{docs.length}</Text><Text style={styles.heroStatLabel}>Documentos</Text></View>
              <View><Text style={styles.heroStat}>{msgs.length}</Text><Text style={styles.heroStatLabel}>Mensajes</Text></View>
            </View>
          </View>

          <Card>
            <H3>Estado de sus expedientes</H3>
            {cases.length === 0 ? <Muted style={{ marginTop: spacing.sm }}>No hay expedientes activos.</Muted> : cases.map((c) => (
              <View key={c.id} style={styles.caseRow}>
                <Ionicons name="folder-open" size={18} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <Body>{c.title}</Body>
                  <Muted style={{ fontSize: 11 }}>{c.code} · Estado: {c.status}</Muted>
                  {c.next_deadline && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                      <Ionicons name="flag" size={11} color={colors.warning} />
                      <Muted style={{ fontSize: 11, color: colors.warning }}>Próximo hito: {c.next_deadline}</Muted>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </Card>

          <Card>
            <H3>Documentos compartidos</H3>
            {docs.length === 0 ? <Muted style={{ marginTop: spacing.sm }}>Sin documentos.</Muted> : docs.map((d) => (
              <View key={d.id} style={styles.caseRow}>
                <Ionicons name="document-text-outline" size={18} color={colors.onSurfaceSecondary} />
                <View style={{ flex: 1 }}>
                  <Body>{d.name}</Body>
                  <Muted style={{ fontSize: 11 }}>{d.category}</Muted>
                </View>
                <Ionicons name="download-outline" size={18} color={colors.brand} />
              </View>
            ))}
          </Card>

          <Card>
            <H3>Mensajes con el despacho</H3>
            {msgs.length === 0 ? <Muted style={{ marginTop: spacing.sm }}>No hay mensajes aún.</Muted> : msgs.map((m) => (
              <View key={m.id} style={[styles.msg, m.from_role === "cliente" ? styles.msgMine : styles.msgFirm]}>
                <Muted style={{ fontSize: 10 }}>{m.from_name} · {new Date(m.created_at).toLocaleString("es-ES")}</Muted>
                <Body>{m.content}</Body>
              </View>
            ))}
          </Card>
        </ScrollView>
        <View style={styles.composer}>
          <TextInput testID="portal-message-input" placeholder="Escribir mensaje..." placeholderTextColor={colors.onSurfaceTertiary} value={text} onChangeText={setText} style={styles.input} />
          <Pressable testID="portal-send-button" onPress={send} style={styles.sendBtn}><Ionicons name="send" size={18} color="#fff" /></Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.lg, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  caseRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm },
  msg: { padding: spacing.sm, borderRadius: radius.md, marginTop: spacing.sm, maxWidth: "85%" },
  msgFirm: { backgroundColor: colors.brandTertiary, alignSelf: "flex-start" },
  msgMine: { backgroundColor: colors.surfaceTertiary, alignSelf: "flex-end" },
  composer: { flexDirection: "row", gap: 8, padding: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: spacing.xl },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 10, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: colors.surfaceInverse, padding: spacing.xl, borderRadius: radius.lg },
  heroLabel: { color: colors.brandSecondary, fontSize: 10, letterSpacing: 1.5, fontWeight: "600", marginLeft: 2 },
  heroTitle: { color: "#fff", fontSize: 30, fontFamily: "Georgia", marginTop: 6, letterSpacing: -0.5 },
  heroSub: { color: "rgba(255,255,255,0.75)", fontSize: 13, marginTop: 4 },
  heroStat: { color: "#fff", fontSize: 22, fontWeight: "700" },
  heroStatLabel: { color: "rgba(255,255,255,0.6)", fontSize: 11, marginTop: 2, letterSpacing: 0.5 },
});
