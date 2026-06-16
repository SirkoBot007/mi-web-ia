import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/lib/api";
import { Card, H1, H2, H3, Body, Muted, Loader, colors, spacing, radius } from "@/src/components/ui";

export default function Calendario() {
  const router = useRouter();
  const [events, setEvents] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    (async () => {
      try { const [e, t] = await Promise.all([api.listEvents(), api.listTasks()]); setEvents(e); setTasks(t); }
      catch (err) { console.warn(err); } finally { setLoading(false); }
    })();
  }, []));

  if (loading) return <SafeAreaView style={{ flex: 1 }}><Loader /></SafeAreaView>;

  const grouped: Record<string, any[]> = {};
  events.forEach(e => {
    const d = e.datetime?.slice(0, 10) || "—";
    (grouped[d] = grouped[d] || []).push(e);
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surfaceSecondary }} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.onSurface} /></Pressable>
        <Text style={styles.topTitle}>Calendario</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
        <H1 style={{ fontFamily: "Georgia" }}>Agenda</H1>
        {Object.keys(grouped).sort().map((day) => (
          <Card key={day}>
            <H3>{new Date(day).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</H3>
            {grouped[day].map((e) => (
              <View key={e.id} style={styles.row}>
                <Ionicons name="time-outline" size={16} color={colors.brand} />
                <View style={{ flex: 1 }}>
                  <Body>{e.title}</Body>
                  <Muted style={{ fontSize: 11 }}>{new Date(e.datetime).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} · {e.location || "—"}</Muted>
                </View>
              </View>
            ))}
          </Card>
        ))}
        {events.length === 0 && <Muted style={{ textAlign: "center", padding: spacing.xl }}>No hay eventos programados.</Muted>}

        <H2 style={{ marginTop: spacing.lg }}>Tareas</H2>
        {tasks.map((t) => (
          <View key={t.id} style={[styles.taskCard, t.completed && { opacity: 0.5 }]}>
            <Ionicons name={t.completed ? "checkmark-circle" : "ellipse-outline"} size={20} color={t.completed ? colors.success : t.priority === "alta" ? colors.error : colors.brand} />
            <View style={{ flex: 1 }}>
              <Body>{t.title}</Body>
              <Muted style={{ fontSize: 11 }}>Vence {t.due_date || "—"} · prio {t.priority}</Muted>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  topTitle: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm },
  taskCard: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
});
