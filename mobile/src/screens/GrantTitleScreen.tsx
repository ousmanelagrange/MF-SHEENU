import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { Button, Empty, FormScreen, Loader, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { Title, TitleHolding } from "../types";

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("fr-FR") : "date inconnue";
}

export function GrantTitleScreen({
  id,
  onDone,
  canManage = true,
}: {
  id: string;
  onDone: () => void;
  canManage?: boolean;
}) {
  const [titles, setTitles] = useState<Title[]>([]);
  const [holdings, setHoldings] = useState<TitleHolding[]>([]);
  const [changing, setChanging] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const titleName = (titleId: string) => titles.find((t) => t.id === titleId)?.name ?? "Titre inconnu";

  const load = useCallback(async () => {
    const [catalog, items] = await Promise.all([
      api<Title[]>("/titles"),
      api<TitleHolding[]>(`/persons/${id}/titles`),
    ]);
    setTitles(catalog);
    setHoldings(items);
  }, [id]);

  useEffect(() => {
    void load()
      .catch((e: Error) => Alert.alert("Titres", e.message))
      .finally(() => setLoading(false));
  }, [load]);

  const grant = async (titleId: string) => {
    setBusy(true);
    try {
      await api(`/persons/${id}/titles`, { method: "POST", body: { title_id: titleId } });
      onDone();
    } catch (e) {
      Alert.alert("Titre", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const change = async (holdingId: string, titleId: string) => {
    setBusy(true);
    try {
      await api(`/title-holdings/${holdingId}`, { method: "PATCH", body: { title_id: titleId } });
      setChanging(null);
      onDone();
    } catch (e) {
      Alert.alert("Titre", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = (holding: TitleHolding) => {
    Alert.alert(
      "Retirer le titre",
      `Retirer « ${titleName(holding.title_id)} » de cette personne ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Retirer",
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void api(`/title-holdings/${holding.id}`, { method: "DELETE" })
              .then(onDone)
              .catch((e: Error) => Alert.alert("Titre", e.message))
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  if (loading) return <Loader />;

  if (!canManage) {
    return (
      <FormScreen>
        <Text style={s.h1}>Titres</Text>
        <Text style={[s.lead, { marginTop: 12 }]}>Seul un administrateur peut modifier les titres attribués.</Text>
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Text style={s.h1}>Gérer les titres</Text>
      <Text style={[s.lead, { marginTop: 8 }]}>Modifier ou retirer un titre déjà attribué, ou en attribuer un nouveau.</Text>

      <Text style={s.section}>TITRES ATTRIBUÉS</Text>
      {holdings.length === 0 ? (
        <Empty text="Aucun titre attribué." />
      ) : (
        holdings.map((h) => (
          <View key={h.id} style={local.card}>
            <Text style={s.name}>{titleName(h.title_id)}</Text>
            <Text style={s.sub}>
              {formatDate(h.conferred_on)}
              {h.conferred_by ? ` · ${h.conferred_by}` : ""}
              {h.ended_on ? " · retiré" : ""}
            </Text>
            <View style={local.actions}>
              <Button
                title={changing === h.id ? "Annuler" : "Modifier"}
                kind="ghost"
                disabled={busy}
                onPress={() => setChanging(changing === h.id ? null : h.id)}
              />
              <Button title="Retirer" kind="ghost" disabled={busy} onPress={() => revoke(h)} />
            </View>
            {changing === h.id && (
              <View style={local.options}>
                {titles.map((t) => (
                  <Pressable
                    key={t.id}
                    onPress={() => void change(h.id, t.id)}
                    disabled={busy}
                    style={({ pressed }) => [local.option, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={{ fontFamily: fonts.ui, color: colors.indigo900 }}>{t.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ))
      )}

      <Text style={s.section}>ATTRIBUER UN TITRE</Text>
      {titles.length === 0 ? (
        <Empty text="Aucun titre disponible." />
      ) : (
        titles.map((t) => (
          <View key={t.id} style={local.card}>
            <Text style={s.name}>{t.name}</Text>
            <Button title="Attribuer" disabled={busy} onPress={() => void grant(t.id)} />
          </View>
        ))
      )}
    </FormScreen>
  );
}

const local = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    gap: 10,
  },
  actions: { flexDirection: "row", gap: 8 },
  options: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 8, gap: 2 },
  option: { paddingVertical: 10, paddingHorizontal: 6 },
});
