import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, Share, Text, View } from "react-native";
import { api, getApiUrl, session } from "../api";
import { Button, PersonRow, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { DuplicatePair } from "../types";

export function DataScreen() {
  const [pairs, setPairs] = useState<DuplicatePair[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [gedcom, setGedcom] = useState<string | null>(null);

  const load = useCallback(() => {
    setPairs(null);
    void api<DuplicatePair[]>("/duplicates").then(setPairs).catch(() => setPairs([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const exportGedcom = async () => {
    setExporting(true);
    try {
      const headers: Record<string, string> = {};
      if (session.access) headers.Authorization = `Bearer ${session.access}`;
      if (session.family) headers["X-Family-Id"] = session.family;
      const res = await fetch(`${getApiUrl()}/api/v1/export/gedcom`, { headers });
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      const text = await res.text();
      setGedcom(text);
    } catch (e) {
      Alert.alert("Export", (e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const shareGedcom = async () => {
    if (!gedcom) return;
    try {
      await Share.share({ message: gedcom.slice(0, 12000), title: "Export GEDCOM" });
    } catch {
      return;
    }
  };

  const merge = (keepId: string, otherId: string, keepName: string, otherName: string) => {
    Alert.alert("Fusionner les fiches ?", `${otherName} sera fusionnée dans ${keepName}.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Fusionner",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/persons/${keepId}/merge`, { method: "POST", body: { other_id: otherId } });
            load();
          } catch (e) {
            Alert.alert("Fusion", (e as Error).message);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      <Text style={s.h1}>Données</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>
        Export GEDCOM et doublons à vérifier. L'import GEDCOM reste disponible sur le web.
      </Text>

      <Text style={[s.section, { paddingHorizontal: 0 }]}>Export GEDCOM</Text>
      <Button title={exporting ? "Export…" : "Générer l'export GEDCOM"} onPress={exportGedcom} disabled={exporting} />
      {gedcom && (
        <View style={{ marginTop: 12, gap: 10 }}>
          <Text style={s.sub}>{gedcom.length} caractères générés.</Text>
          <Button title="Partager / copier le texte" kind="ghost" onPress={shareGedcom} />
          <View style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12 }}>
            <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: colors.muted }} numberOfLines={16}>
              {gedcom.slice(0, 3000)}
            </Text>
          </View>
        </View>
      )}

      <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Doublons possibles</Text>
      <Text style={[s.lead, { marginBottom: 10 }]}>Même prénom et nom, années proches. Choisissez la fiche à garder.</Text>
      {!pairs && <Text style={s.lead}>Chargement…</Text>}
      {pairs?.length === 0 && <Text style={s.lead}>Aucun doublon détecté.</Text>}
      {pairs?.map(({ a, b }) => (
        <View key={`${a.id}-${b.id}`} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12, marginBottom: 10, gap: 8 }}>
          <PersonRow person={a} />
          <PersonRow person={b} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Garder A" kind="ghost" onPress={() => merge(a.id, b.id, a.display_name, b.display_name)} /></View>
            <View style={{ flex: 1 }}><Button title="Garder B" kind="ghost" onPress={() => merge(b.id, a.id, b.display_name, a.display_name)} /></View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
