import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, FlatList, Pressable, RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H2, H3, Body, Muted, Loader, Chip, PrimaryButton, PriorityBadge, ScreenHeader, colors, spacing, radius } from "@/src/components/ui";
import { PIPELINE_STAGES } from "@/src/lib/theme";

export default function Leads() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("todos");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", matter_type: "", description: "", source: "Web" });

  const load = async () => {
    try { setItems(await api.listLeads()); }
    catch (e) { console.warn(e); } finally { setLoading(false); setRefreshing(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const stageLabel = (k: string) => PIPELINE_STAGES.find(s => s.key === k)?.label || k;
  const filtered = filter === "todos" ? items : items.filter((i) => i.status === filter);

  const create = async () => {
    if (!form.name.trim()) return;
    await api.createLead(form);
    setForm({ name: "", email: "", phone: "", matter_type: "", description: "", source: "Web" });
    setModal(false);
    load();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <ScreenHeader
        testID="leads-header"
        title="Leads"
        subtitle={`${items.length} en pipeline`}
        right={
          <Pressable testID="new-lead-button" onPress={() => setModal(true)} style={styles.iconBtn}>
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8, paddingBottom: spacing.sm }} style={{ height: 56, maxHeight: 56 }}>
        <Chip testID="chip-todos" label="Todos" active={filter === "todos"} onPress={() => setFilter("todos")} />
        {PIPELINE_STAGES.map((s) => (
          <Chip key={s.key} testID={`chip-${s.key}`} label={s.label} active={filter === s.key} onPress={() => setFilter(s.key)} />
        ))}
      </ScrollView>

      {loading ? <Loader /> : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Muted style={{ textAlign: "center", padding: spacing.xl }}>No hay leads en esta etapa.</Muted>}
          renderItem={({ item }) => (
            <Pressable testID={`lead-row-${item.id}`} onPress={() => router.push(`/lead/${item.id}`)} style={styles.row}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{item.name?.[0] || "?"}</Text></View>
              <View style={{ flex: 1 }}>
                <H3>{item.name}</H3>
                <Muted numberOfLines={1}>{item.matter_type || "—"}</Muted>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <View style={styles.stageBadge}><Text style={styles.stageText}>{stageLabel(item.status)}</Text></View>
                  <PriorityBadge priority={item.ai_priority} />
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
            </Pressable>
          )}
        />
      )}

      <Modal visible={modal} animationType="slide" transparent onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalRoot}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md }}>
              <H2>Nuevo Lead</H2>
              <Pressable onPress={() => setModal(false)} testID="close-modal"><Ionicons name="close" size={24} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView>
              <TextInput testID="lead-name-input" placeholder="Nombre completo" placeholderTextColor={colors.onSurfaceTertiary} value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} style={styles.input} />
              <TextInput placeholder="Email" placeholderTextColor={colors.onSurfaceTertiary} value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} style={styles.input} autoCapitalize="none" keyboardType="email-address" />
              <TextInput placeholder="Teléfono" placeholderTextColor={colors.onSurfaceTertiary} value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} style={styles.input} keyboardType="phone-pad" />
              <TextInput placeholder="Tipo de asunto" placeholderTextColor={colors.onSurfaceTertiary} value={form.matter_type} onChangeText={(v) => setForm({ ...form, matter_type: v })} style={styles.input} />
              <TextInput placeholder="Descripción del caso" placeholderTextColor={colors.onSurfaceTertiary} value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} style={[styles.input, { height: 80 }]} multiline />
              <PrimaryButton testID="save-lead-button" title="Crear lead" onPress={create} style={{ marginTop: spacing.md }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  iconBtn: { backgroundColor: colors.brand, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand, fontWeight: "700", fontSize: 16 },
  stageBadge: { paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill },
  stageText: { fontSize: 11, color: colors.onSurfaceSecondary, fontWeight: "500" },
  modalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: colors.surface, padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "85%" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, marginBottom: spacing.sm, fontSize: 14, color: colors.onSurface, backgroundColor: colors.surface },
});
