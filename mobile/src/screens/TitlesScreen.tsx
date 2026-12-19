import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { Button, Field, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { Title } from "../types";

export function TitlesScreen({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<Title[]>([]);
  const [editing, setEditing] = useState<Partial<Title> | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    void api<Title[]>("/titles").then(setItems).catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!editing?.name) return;
    setBusy(true);
    try {
      const body = {
        name: editing.name,
        abbreviation: editing.abbreviation || null,
        precedence: Number(editing.precedence ?? 50),
        badge_color: editing.badge_color || "#9C7428",
        hereditary: !!editing.hereditary,
        description: editing.description || null,
      };
      if (editing.id) await api(`/titles/${editing.id}`, { method: "PATCH", body });
      else await api("/titles", { method: "POST", body });
      setEditing(null);
      load();
    } catch (e) {
      Alert.alert("Titre", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = (t: Title) => {
    Alert.alert("Supprimer ce titre ?", "Il sera retiré de toutes les personnes qui le portent.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/titles/${t.id}`, { method: "DELETE" });
            load();
          } catch (e) {
            Alert.alert("Titre", (e as Error).message);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Text style={s.h1}>Titres</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>
        Les titres de la famille. Le rang fixe l'ordre de préséance : plus il est petit, plus le titre est élevé.
      </Text>
      {canManage && !editing && (
        <Button title="Ajouter un titre" onPress={() => setEditing({ precedence: 50, badge_color: "#9C7428", hereditary: false })} />
      )}

      {editing && (
        <View style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 14, marginVertical: 16, gap: 4 }}>
          <Text style={[s.name, { marginBottom: 8 }]}>{editing.id ? "Modifier le titre" : "Nouveau titre"}</Text>
          <Field label="Nom" value={editing.name ?? ""} onChangeText={(v) => setEditing({ ...editing, name: v })} />
          <Field label="Abréviation (optionnelle)" value={editing.abbreviation ?? ""} onChangeText={(v) => setEditing({ ...editing, abbreviation: v })} />
          <Field label="Rang de préséance" value={String(editing.precedence ?? 50)} onChangeText={(v) => setEditing({ ...editing, precedence: Number(v.replace(/[^0-9]/g, "") || 0) })} keyboardType="number-pad" />
          <Field label="Couleur (#RRGGBB)" value={editing.badge_color ?? "#9C7428"} onChangeText={(v) => setEditing({ ...editing, badge_color: v })} autoCapitalize="characters" />
          <Field label="Description" value={editing.description ?? ""} onChangeText={(v) => setEditing({ ...editing, description: v })} multiline />
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            <View style={{ flex: 1 }}><Button title="Annuler" kind="ghost" onPress={() => setEditing(null)} /></View>
            <View style={{ flex: 1 }}><Button title={busy ? "Enregistrement…" : "Enregistrer"} onPress={save} disabled={busy || !editing.name?.trim()} /></View>
          </View>
        </View>
      )}

      <View style={{ marginTop: 12, gap: 10 }}>
        {items.map((t) => (
          <View key={t.id} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: t.badge_color }} />
              <Text style={{ fontFamily: fonts.name, fontSize: 18, color: colors.indigo900, flex: 1 }}>
                {t.name}{t.abbreviation && t.abbreviation !== t.name ? ` (${t.abbreviation})` : ""}
              </Text>
              <Text style={s.meta}>rang {t.precedence}</Text>
            </View>
            {t.description ? <Text style={[s.sub, { marginTop: 6 }]}>{t.description}</Text> : null}
            <Text style={[s.sub, { marginTop: 4 }]}>{t.hereditary ? "Transmissible" : "Non transmissible"}</Text>
            {canManage && (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}><Button title="Modifier" kind="ghost" onPress={() => setEditing(t)} /></View>
                <View style={{ flex: 1 }}><Button title="Supprimer" kind="ghost" onPress={() => remove(t)} /></View>
              </View>
            )}
          </View>
        ))}
        {items.length === 0 && <Text style={s.lead}>Aucun titre pour l'instant.</Text>}
      </View>
    </ScrollView>
  );
}
