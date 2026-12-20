// Écran de connexion (e-mail ou téléphone, mot de passe).

import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, getApiUrl, ping, session, setApiUrl } from "../api";
import { Button, Field, Mark, s } from "../components/ui";
import { colors, fonts } from "../theme";

export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState(getApiUrl());
  const [serverInfo, setServerInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setServer(getApiUrl());
  }, []);

  const saveServer = async () => {
    setBusy(true);
    setServerInfo(null);
    try {
      if (!/^https?:\/\/\S+/i.test(server.trim())) throw new Error("Utilisez une adresse http:// ou https://");
      await setApiUrl(server);
      const ok = await ping();
      setServerInfo(ok ? "Serveur accessible." : "Adresse enregistrée, mais serveur injoignable.");
    } catch (e) {
      setServerInfo((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const t = await api<{ access_token: string; refresh_token: string }>("/auth/login", {
        method: "POST",
        body: { login, password },
      });
      await session.setTokens(t.access_token, t.refresh_token);
      onLoggedIn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 48, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Mark size={34} />
            <Text style={{ fontFamily: fonts.name, fontSize: 22, color: colors.indigo900 }}>Sheenu</Text>
          </View>
          <Text style={[s.h1, { marginTop: 40 }]}>Se connecter</Text>
          <Text style={[s.lead, { marginTop: 6, marginBottom: 28 }]}>Avec l'e-mail ou le numéro de téléphone utilisé à l'inscription.</Text>
          {error && <Text style={s.error}>{error}</Text>}
          <Field label="E-mail ou téléphone" value={login} onChangeText={setLogin} autoCapitalize="none" autoComplete="username" />
          <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          <Button title={busy ? "Connexion…" : "Se connecter"} onPress={submit} disabled={busy || !login || !password} />

          <Text style={[s.section, { paddingHorizontal: 0, marginTop: 24 }]}>Adresse du serveur</Text>
          <Text style={[s.lead, { marginBottom: 10, fontSize: 14 }]}>
            À changer uniquement si l'APK doit parler à une autre API : l'adresse est enregistrée sur ce téléphone.
          </Text>
          <Field
            label="API"
            value={server}
            onChangeText={setServer}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Button title={busy ? "Vérification…" : "Enregistrer et tester"} kind="ghost" onPress={saveServer} disabled={busy || !server.trim()} />
          {serverInfo && <Text style={[s.lead, { marginTop: 8, fontSize: 13 }]}>{serverInfo}</Text>}

          <Text style={[s.lead, { marginTop: 24, fontSize: 14 }]}>
            Pas encore de compte ? Ouvrez le lien d'invitation reçu sur WhatsApp pour vous inscrire.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
