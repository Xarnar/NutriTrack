import React, { useState } from "react";
import { Feather } from "@expo/vector-icons";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Badge } from "@/components/Badge";
import { authCredentialsSchema } from "@/data/sync";
import {
  useNutriTrack,
  type AuthStatus,
  type SyncStatus,
} from "@/state/NutriTrackProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import { formatDateTimeShort } from "@/utils/formatters";

interface AccountSyncModalProps {
  visible: boolean;
  onClose: () => void;
}

type AuthFormMode = "sign_in" | "sign_up";

function formatPendingOperations(count: number): string {
  if (count === 0) {
    return "0 operaciones pendientes";
  }
  if (count === 1) {
    return "1 operación pendiente";
  }
  return `${count} operaciones pendientes`;
}

function getStatusBadgeInfo(
  authStatus: AuthStatus,
  syncStatus: SyncStatus
): { label: string; variant: "neutral" | "primary" | "accent" | "water" } {
  if (authStatus === "unconfigured") {
    return { label: "Modo local", variant: "neutral" };
  }
  if (authStatus === "signed_out") {
    return { label: "Sin sesión", variant: "neutral" };
  }
  if (syncStatus === "syncing") {
    return { label: "Sincronizando…", variant: "water" };
  }
  if (syncStatus === "error") {
    return { label: "Error de sincronización", variant: "accent" };
  }
  if (syncStatus === "synced") {
    return { label: "Sincronizado", variant: "primary" };
  }
  return { label: "Sesión activa", variant: "primary" };
}

export function AccountSyncModal({ visible, onClose }: AccountSyncModalProps) {
  const { colors } = useTheme();
  const {
    authStatus,
    userEmail,
    syncStatus,
    syncError,
    lastSyncedAt,
    pendingOutboxCount,
    signIn,
    signUp,
    signOut,
    syncNow,
  } = useNutriTrack();

  const [mode, setMode] = useState<AuthFormMode>("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  const badgeInfo = getStatusBadgeInfo(authStatus, syncStatus);
  const isBusy = submitting || syncStatus === "syncing";

  const handleClose = () => {
    setFormError(null);
    setFormMessage(null);
    onClose();
  };

  const handleAuthSubmit = async () => {
    setFormError(null);
    setFormMessage(null);

    const parsed = authCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ??
          "Revisa tu correo electrónico y contraseña."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "sign_in") {
        const res = await signIn(parsed.data.email, parsed.data.password);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
        setPassword("");
        setFormMessage("Sesión iniciada. Sincronizando tus datos…");
      } else {
        const res = await signUp(parsed.data.email, parsed.data.password);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
        setPassword("");
        if (res.data.requiresEmailConfirmation) {
          setFormMessage(
            "Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta antes de iniciar sesión."
          );
        } else {
          setFormMessage("Cuenta creada e iniciada. Sincronizando tus datos…");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncNow = async () => {
    setFormError(null);
    setFormMessage(null);
    const res = await syncNow();
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    if (res.data.syncedCount > 0) {
      setFormMessage(
        `Sincronización completada (${res.data.syncedCount} ${
          res.data.syncedCount === 1 ? "cambio enviado" : "cambios enviados"
        }).`
      );
    } else {
      setFormMessage("Tus datos están al día con la nube.");
    }
  };

  const handleSignOut = async () => {
    setFormError(null);
    setFormMessage(null);
    setSubmitting(true);
    try {
      const res = await signOut();
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setFormMessage(
        "Sesión cerrada. Tus datos siguen guardados localmente en este dispositivo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.dialogHeader}>
            <View style={styles.dialogHeaderText}>
              <Text style={[typeScale.title, { color: colors.text }]}>
                Cuenta y sincronización
              </Text>
              <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                Respaldo opcional en la nube manteniendo modo offline-first.
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar ventana de cuenta y sincronización"
              style={[
                styles.closeButton,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="x" size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.dialogScroll}
            contentContainerStyle={styles.dialogBody}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.statusRow}>
              <Badge label={badgeInfo.label} variant={badgeInfo.variant} />
              <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                {formatPendingOperations(pendingOutboxCount)}
              </Text>
            </View>

            {authStatus === "unconfigured" ? (
              <View
                style={[
                  styles.infoBox,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[typeScale.section, { color: colors.text }]}>
                  Modo local activo
                </Text>
                <Text style={[typeScale.body, { color: colors.textMuted }]}>
                  Este entorno no tiene configuradas las variables públicas de
                  Supabase (`EXPO_PUBLIC_SUPABASE_URL` y
                  `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Puedes usar NutriTrack con total normalidad: todos tus
                  registros, recetas, despensa y compras se guardan de forma
                  segura en este dispositivo.
                </Text>
              </View>
            ) : authStatus === "signed_in" ? (
              <View style={styles.sectionStack}>
                <View
                  style={[
                    styles.infoBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[typeScale.label, { color: colors.textMuted }]}>
                    Sesión activa
                  </Text>
                  <Text
                    style={[
                      typeScale.body,
                      { color: colors.text, fontWeight: "600" },
                    ]}
                  >
                    {userEmail ?? "Cuenta conectada"}
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    Cola local: {formatPendingOperations(pendingOutboxCount)}
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    Última sincronización:{" "}
                    {lastSyncedAt
                      ? formatDateTimeShort(lastSyncedAt)
                      : "Aún sin sincronizar"}
                  </Text>
                </View>

                {syncError ? (
                  <Text
                    accessibilityRole="alert"
                    style={[typeScale.caption, { color: colors.danger }]}
                  >
                    {syncError}
                  </Text>
                ) : null}

                {formError && formError !== syncError ? (
                  <Text
                    accessibilityRole="alert"
                    style={[typeScale.caption, { color: colors.danger }]}
                  >
                    {formError}
                  </Text>
                ) : null}

                {formMessage ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[typeScale.caption, { color: colors.success }]}
                  >
                    {formMessage}
                  </Text>
                ) : null}

                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => void handleSyncNow()}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Sincronizar ahora con la nube"
                    style={[
                      styles.primaryButton,
                      {
                        backgroundColor: colors.primary,
                        opacity: isBusy ? 0.6 : 1,
                      },
                    ]}
                  >
                    <Feather
                      name="refresh-cw"
                      size={16}
                      color={colors.primaryText}
                    />
                    <Text
                      style={[
                        typeScale.label,
                        { color: colors.primaryText, fontWeight: "600" },
                      ]}
                    >
                      {syncStatus === "syncing"
                        ? "Sincronizando…"
                        : "Sincronizar ahora"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handleSignOut()}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar sesión"
                    style={[
                      styles.secondaryButton,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        opacity: isBusy ? 0.6 : 1,
                      },
                    ]}
                  >
                    <Feather name="log-out" size={16} color={colors.text} />
                    <Text style={[typeScale.label, { color: colors.text }]}>
                      Cerrar sesión
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.sectionStack}>
                <View style={styles.modeToggleRow}>
                  {(
                    [
                      { key: "sign_in", label: "Iniciar sesión" },
                      { key: "sign_up", label: "Crear cuenta" },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.key;
                    return (
                      <Pressable
                        key={tab.key}
                        onPress={() => {
                          setMode(tab.key);
                          setFormError(null);
                          setFormMessage(null);
                        }}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={tab.label}
                        style={[
                          styles.modeTab,
                          {
                            backgroundColor: active
                              ? colors.primarySoft
                              : colors.surfaceMuted,
                            borderColor: active
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typeScale.label,
                            {
                              color: active ? colors.primary : colors.textMuted,
                              fontWeight: active ? "600" : "500",
                            },
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.field}>
                  <Text style={[typeScale.label, { color: colors.text }]}>
                    Correo electrónico
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    placeholder="tu-correo@ejemplo.com"
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Correo electrónico"
                    style={[
                      styles.input,
                      typeScale.body,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[typeScale.label, { color: colors.text }]}>
                    Contraseña
                  </Text>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={
                      mode === "sign_in" ? "current-password" : "new-password"
                    }
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Contraseña"
                    style={[
                      styles.input,
                      typeScale.body,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                </View>

                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Al iniciar sesión se enviarán tus cambios pendientes (
                  {formatPendingOperations(pendingOutboxCount)}) y se combinarán
                  de forma segura con tus datos en la nube.
                </Text>

                {formError ? (
                  <Text
                    accessibilityRole="alert"
                    style={[typeScale.caption, { color: colors.danger }]}
                  >
                    {formError}
                  </Text>
                ) : null}

                {formMessage ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[typeScale.caption, { color: colors.success }]}
                  >
                    {formMessage}
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => void handleAuthSubmit()}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel={
                    mode === "sign_in"
                      ? "Iniciar sesión con correo y contraseña"
                      : "Crear cuenta nueva"
                  }
                  style={[
                    styles.primaryButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: submitting ? 0.6 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typeScale.label,
                      { color: colors.primaryText, fontWeight: "600" },
                    ]}
                  >
                    {submitting
                      ? "Procesando…"
                      : mode === "sign_in"
                        ? "Iniciar sesión"
                        : "Crear cuenta"}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 25, 22, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "88%",
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  dialogHeaderText: {
    flex: 1,
    gap: 2,
  },
  closeButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogScroll: {
    flexGrow: 0,
  },
  dialogBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  infoBox: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.md,
    gap: spacing.xs,
  },
  sectionStack: {
    gap: spacing.md,
  },
  modeToggleRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  modeTab: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  primaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  secondaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
});
