import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, FlatList, Pressable, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { CASE_STATUSES } from "@/src/lib/theme";
import { H3, Body, Muted, Loader, Chip, ScreenHeader, colors, spacing, radius } from "@/src/components/ui";

export default function Expedientes() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("todos");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try { setItems(await api.listCases()); }
    catch (e) { console.warn(e); } finally { setLoading(false); setRefreshing(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const filtered = filter === "todos" ? items : items.filter((i) => i.status === filter);
  const statusLabel = (k: string) => CASE_STATUSES.find(s => s.key === k)?.label || k;
  const statusColor = (k: string) => k === "en_progreso" ? colors.brand : k === "espera" ? colors.warning : colors.onSurfaceTertiary;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <ScreenHeader testID="cases-header" title="Expedientes" subtitle={`${items.length} en total`} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8, paddingBottom: spacing.sm }} style={{ height: 56, maxHeight: 56 }}>
        <Chip testID="chip-cases-todos" label="Todos" active={filter === "todos"} onPress={() => setFilter("todos")} />
        {CASE_STATUSES.map((s) => (
          <Chip key={s.key} testID={`chip-case-${s.key}`} label={s.label} active={filter === s.key} onPress={() => setFilter(s.key)} />
        ))}
      </ScrollView>
      {loading ? <Loader /> : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Muted style={{ textAlign: "center", padding: spacing.xl }}>No hay expedientes.</Muted>}
          renderItem={({ item }) => (
            <Pressable testID={`case-row-${item.id}`} onPress={() => router.push(`/expediente/${item.id}`)} style={styles.card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <Muted style={{ fontFamily: "monospace", fontSize: 11 }}>{item.code}</Muted>
                  <H3 style={{ marginTop: 4 }}>{item.title}</H3>
                  <Muted style={{ marginTop: 2 }}>{item.client_name} · {item.matter_type}</Muted>
                </View>
                {item.ai_summary && <Ionicons name="sparkles" size={16} color={colors.brandSecondary} />}
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider }}>
                <View style={[styles.statusBadge, { backgroundColor: statusColor(item.status) + "20" }]}>
                  <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{statusLabel(item.status)}</Text>
                </View>
                <Muted style={{ fontSize: 11 }}>{item.next_deadline ? `📅 ${item.next_deadline}` : ""}</Muted>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  statusText: { fontSize: 11, fontWeight: "600" },
});
