import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput, KeyboardAvoidingView, Platform, ScrollView, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/contexts/AuthContext";
import { PrimaryButton, colors, spacing, radius } from "@/src/components/ui";
import { Ionicons } from "@expo/vector-icons";

const BG = "https://images.unsplash.com/photo-1462556791646-c201b8241a94?crop=entropy&cs=srgb&fm=jpg&w=1200&q=80";

const DEMOS = [
  { label: "Admin", email: "admin@legalflow.es", pwd: "Admin123!" },
  { label: "Abogado", email: "abogado@legalflow.es", pwd: "Abogado123!" },
  { label: "Asistente", email: "asistente@legalflow.es", pwd: "Asistente123!" },
  { label: "Cliente", email: "cliente@legalflow.es", pwd: "Cliente123!" },
];

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const onLogin = async (em?: string, pw?: string) => {
    setErr("");
    setLoading(true);
    try {
      await login(em || email, pw || password);
      // navigation happens in index.tsx via auth state
      router.replace("/");
    } catch (e: any) {
      setErr(e.message || "Error al iniciar sesión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Image source={{ uri: BG }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={["rgba(15,23,42,0.6)", "rgba(15,23,42,0.95)"]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandWrap}>
            <Ionicons name="shield-checkmark" size={42} color={colors.brandSecondary} />
            <Text style={styles.brandTitle}>LegalFlow</Text>
            <Text style={styles.brandSub}>AI CRM para despachos jurídicos</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Iniciar sesión</Text>
            <Text style={styles.cardSubtitle}>Acceda con sus credenciales</Text>

            <Text style={styles.label}>Correo electrónico</Text>
            <TextInput
              testID="login-email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="usuario@despacho.es"
              placeholderTextColor={colors.onSurfaceTertiary}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              testID="login-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={colors.onSurfaceTertiary}
              secureTextEntry
              style={styles.input}
            />
            {err ? <Text style={styles.error}>{err}</Text> : null}
            <PrimaryButton
              testID="login-submit-button"
              title="Entrar"
              onPress={() => onLogin()}
              loading={loading}
              style={{ marginTop: spacing.md }}
            />

            <View style={styles.divider} />
            <Text style={styles.demoLabel}>Cuentas de demostración</Text>
            <View style={styles.demoRow}>
              {DEMOS.map((d) => (
                <Pressable
                  key={d.email}
                  testID={`demo-${d.label.toLowerCase()}-button`}
                  onPress={() => { setEmail(d.email); setPassword(d.pwd); onLogin(d.email, d.pwd); }}
                  style={styles.demoBtn}
                >
                  <Text style={styles.demoText}>{d.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Text style={styles.footer}>© 2026 LegalFlow AI</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceInverse },
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.xxl },
  brandWrap: { alignItems: "center", marginBottom: spacing.xl },
  brandTitle: { fontSize: 38, color: "#fff", fontWeight: "700", letterSpacing: -1, marginTop: 8, fontFamily: Platform.OS === "ios" ? "Georgia" : "serif" },
  brandSub: { color: "rgba(255,255,255,0.7)", marginTop: 4, fontSize: 13 },
  card: { backgroundColor: "rgba(255,255,255,0.97)", borderRadius: radius.lg, padding: spacing.xl },
  cardTitle: { fontSize: 22, fontWeight: "700", color: colors.onSurface, marginBottom: 4 },
  cardSubtitle: { color: colors.onSurfaceSecondary, marginBottom: spacing.lg, fontSize: 13 },
  label: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: spacing.md, marginBottom: 6, fontWeight: "500" },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, color: colors.onSurface,
    backgroundColor: colors.surface,
  },
  error: { color: colors.error, fontSize: 13, marginTop: spacing.sm },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.lg },
  demoLabel: { fontSize: 11, color: colors.onSurfaceTertiary, marginBottom: spacing.sm, textAlign: "center", textTransform: "uppercase", letterSpacing: 0.5 },
  demoRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  demoBtn: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill,
    backgroundColor: colors.brandTertiary, borderWidth: 1, borderColor: colors.brand,
  },
  demoText: { color: colors.brand, fontSize: 12, fontWeight: "600" },
  footer: { color: "rgba(255,255,255,0.5)", textAlign: "center", marginTop: spacing.xl, fontSize: 11 },
});
