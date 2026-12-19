import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { api, session } from "../api";
import { Button, Field, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { SessionOut, UserOut } from "../types";

export function AccountScreen({ onLogout }: { onLogout: () => void }) {
  const [me, setMe] = useState<UserOut | null>(null);
  const [fullName, setFullName] = useState("");
  const [locale, setLocale] = useState<"fr" | "en">("fr");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sessions, setSessions] = useState<SessionOut[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [u, ss] = await Promise.all([api<UserOut>("/auth/me"), api<SessionOut[]>("/auth/sessions")]);
      setMe(u);
      setFullName(u.full_name);
      setLocale(u.locale === "en" ? "en" : "fr");
      setSessions(ss);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveProfile = async () => {
    setBusy("profile");
    setError(null);
    try {
      const u = await api<UserOut>("/auth/me", { method: "PATCH", body: { full_name: fullName, locale } });
      setMe(u);
      Alert.alert("Profil", "Profil mis à jour.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const changePassword = async () => {
    setBusy("password");
    setError(null);
    try {
      const t = await api<{ access_token: string; refresh_token: string }>("/auth/password", {
        method: "POST",
        body: { current_password: currentPassword, new_password: newPassword },
      });
      await session.setTokens(t.access_token, t.refresh_token);
      setCurrentPassword("");
      setNewPassword("");
      await load();
      Alert.alert("Mot de passe", "Mot de passe modifié. Les autres sessions ont été fermées.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const closeSession = async (id: string) => {
    try {
      await api(`/auth/sessions/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      Alert.alert("Session", (e as Error).message);
    }
  };

  const logoutAll = async () => {
    Alert.alert("Fermer toutes les sessions", "Déconnecter tous vos appareils, y compris celui-ci ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Tout fermer",
        style: "destructive",
        onPress: async () => {
          try {
            await api("/auth/logout-all", { method: "POST" });
          } catch {
            setError("Déconnexion à distance envoyée, session locale effacée.");
          }
          onLogout();
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Text style={s.h1}>Mon compte</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>
        {me ? `${me.email ?? me.phone ?? ""}` : "Chargement…"}
      </Text>
      {error && <Text style={s.error}>{error}</Text>}

      <Text style={[s.section, { paddingHorizontal: 0 }]}>Profil</Text>
      <Field label="Nom complet" value={fullName} onChangeText={setFullName} />
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
        {(["fr", "en"] as const).map((l) => (
          <View key={l} style={{ flex: 1 }}>
            <Button title={l === "fr" ? "Français" : "English"} kind={locale === l ? "primary" : "ghost"} onPress={() => setLocale(l)} />
          </View>
        ))}
      </View>
      <Button title={busy === "profile" ? "Enregistrement…" : "Enregistrer"} onPress={saveProfile} disabled={busy !== null || !fullName.trim()} />

      <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Mot de passe</Text>
      <Field label="Mot de passe actuel" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
      <Field label="Nouveau mot de passe" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
      <Button
        title={busy === "password" ? "Modification…" : "Changer le mot de passe"}
        onPress={changePassword}
        disabled={busy !== null || !currentPassword || newPassword.length < 8}
      />

      <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Sessions actives</Text>
      {sessions.map((sess) => (
        <View key={sess.id} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12, marginBottom: 10 }}>
          <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900 }}>
            {sess.current ? "Cet appareil" : "Autre appareil"}
          </Text>
          <Text style={s.sub}>{[sess.ip, sess.user_agent?.slice(0, 60)].filter(Boolean).join(" · ") || "Appareil"}</Text>
          <Text style={s.sub}>Dernière activité : {new Date(sess.last_used_at).toLocaleString("fr-FR")}</Text>
          {!sess.current && (
            <View style={{ marginTop: 8 }}>
              <Button title="Fermer cette session" kind="ghost" onPress={() => closeSession(sess.id)} />
            </View>
          )}
        </View>
      ))}
      <View style={{ marginTop: 8, gap: 10 }}>
        <Button title="Fermer toutes les sessions" kind="ghost" onPress={logoutAll} />
        <Button
          title="Se déconnecter"
          kind="ghost"
          onPress={() => {
            Alert.alert("Se déconnecter", "Voulez-vous vous déconnecter de cet appareil ?", [
              { text: "Annuler", style: "cancel" },
              { text: "Se déconnecter", style: "destructive", onPress: onLogout },
            ]);
          }}
        />
      </View>
    </ScrollView>
  );
}
