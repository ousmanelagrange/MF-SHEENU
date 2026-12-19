import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { Title } from "../types";

export function GrantTitleScreen({ id, onDone }: { id: string; onDone: () => void }) {
  const [titles, setTitles] = useState<Title[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => void api<Title[]>("/titles").then(setTitles), []);
  useEffect(load, [load]);

  const grant = async (titleId: string) => {
    setBusy(titleId);
    try {
      await api(`/persons/${id}/titles`, { method: "POST", body: { title_id: titleId } });
      Alert.alert("Titre attribué", "", [{ text: "OK", onPress: onDone }]);
    } catch (e) {
      Alert.alert("Attribution impossible", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!titles) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20 }}>
      <Text style={s.h1}>Attribuer un titre</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>Choisissez le titre à conférer à cette personne.</Text>
      {titles.map((t) => (
        <Pressable
          key={t.id}
          onPress={() => grant(t.id)}
          disabled={!!busy}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.white, padding: 14, borderRadius: 8, marginBottom: 8 }}
        >
          <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: t.badge_color }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.name, fontSize: 17, color: colors.indigo900 }}>{t.name}</Text>
            <Text style={s.sub}>rang {t.precedence}{t.abbreviation && t.abbreviation !== t.name ? ` · ${t.abbreviation}` : ""}</Text>
          </View>
          {busy === t.id && <ActivityIndicator />}
        </Pressable>
      ))}
      {titles.length === 0 && <Text style={s.lead}>Aucun titre dans cette famille.</Text>}
    </ScrollView>
  );
}
