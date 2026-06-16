import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { H3, Muted, Loader, ScreenHeader, colors, spacing, radius } from "@/src/components/ui";

export default function Clientes() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");

  const load = async () => {
    try { setItems(await api.listClients()); }
    catch (e) { console.warn(e); } finally { setLoading(false); setRefreshing(false); }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const filtered = items.filter((i) => i.name?.toLowerCase().includes(q.toLowerCase()) || i.company?.toLowerCase().includes(q.toLowerCase()));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <ScreenHeader testID="clients-header" title="Clientes" subtitle={`${items.length} registrados`} />
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <View style={styles.search}>
          <Ionicons name="search" size={16} color={colors.onSurfaceTertiary} />
          <TextInput
            testID="client-search-input"
            placeholder="Buscar cliente..."
            placeholderTextColor={colors.onSurfaceTertiary}
            value={q}
            onChangeText={setQ}
            style={{ flex: 1, color: colors.onSurface, fontSize: 14 }}
          />
        </View>
      </View>
      {loading ? <Loader /> : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Muted style={{ textAlign: "center", padding: spacing.xl }}>No hay clientes.</Muted>}
          renderItem={({ item }) => (
            <Pressable testID={`client-row-${item.id}`} onPress={() => router.push(`/cliente/${item.id}`)} style={styles.row}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{item.name?.[0]}</Text></View>
              <View style={{ flex: 1 }}>
                <H3>{item.name}</H3>
                <Muted>{item.company || item.email || "—"}</Muted>
              </View>
              {item.has_portal_access && <Ionicons name="globe-outline" size={16} color={colors.success} />}
              <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceInverse, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
