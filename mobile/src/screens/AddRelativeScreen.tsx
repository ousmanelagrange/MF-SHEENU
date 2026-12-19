import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { PersonPicker } from "../components/PersonPicker";
import { Button, Field, s } from "../components/ui";
import { submitOrPropose, tellProposal } from "../proposals";
import { colors, fonts } from "../theme";
import type { PersonDetail } from "../types";

export type RelativeKind = "child" | "parent" | "spouse";
type Kind = RelativeKind;
const LABEL: Record<Kind, string> = { child: "un enfant", parent: "un parent", spouse: "un conjoint" };
const LINK_KINDS = [
  ["biological", "Filiation biologique"],
  ["adoptive", "Adoption"],
  ["recognized", "Reconnaissance coutumière"],
] as const;
const UNION_KINDS = [
  ["customary", "Union coutumière"],
  ["civil", "Mariage civil"],
  ["religious", "Mariage religieux"],
] as const;

export function AddRelativeScreen({ id, onDone, onCreate }: { id: string; onDone: () => void; onCreate: (kind: Kind) => void }) {
  const [p, setP] = useState<PersonDetail | null>(null);
  const [kind, setKind] = useState<Kind>("child");
  const [other, setOther] = useState<string | undefined>();
  const [linkKind, setLinkKind] = useState<string>("biological");
  const [unionKind, setUnionKind] = useState<string>("customary");
  const [rank, setRank] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => void api<PersonDetail>(`/persons/${id}`).then(setP).catch((e) => Alert.alert("Fiche", (e as Error).message)), [id]);

  const link = useCallback(async () => {
    if (!p || !other) return;
    setBusy(true);
    try {
      const [path, proposalKind, body] =
        kind === "spouse"
          ? (["/unions", "add_union", { person_a_id: p.id, person_b_id: other, kind: unionKind, rank: rank ? Number(rank) : null }] as const)
          : ([
              "/relations/parent-child",
              "add_parent_child",
              kind === "child"
                ? { parent_id: p.id, child_id: other, kind: linkKind }
                : { parent_id: other, child_id: p.id, kind: linkKind },
            ] as const);
      const outcome = await submitOrPropose(() => api(path, { method: "POST", body }), proposalKind, body);
      tellProposal(outcome, "Lien enregistré.");
      if (outcome.status !== "cancelled") {
        setOther(undefined);
        onDone();
      }
    } catch (e) {
      Alert.alert("Lien impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [kind, linkKind, onDone, other, p, rank, unionKind]);

  if (!p) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Text style={s.h1}>Ajouter un proche à {p.first_name}</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>Créez une nouvelle fiche, ou reliez une personne déjà dans l'arbre.</Text>
      <Button title="Créer une nouvelle fiche" onPress={() => onCreate(kind)} />
      <View style={{ height: 24 }} />
      <Text style={s.label}>Relation</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["child", "spouse", "parent"] as Kind[]).map((k) => (
          <View key={k} style={{ flex: 1 }}>
            <Button title={LABEL[k]} kind={kind === k ? "primary" : "ghost"} onPress={() => setKind(k)} />
          </View>
        ))}
      </View>
      <View style={{ height: 16 }} />
      <Text style={s.label}>Personne existante</Text>
      <PersonPicker value={other} onChange={setOther} exclude={[p.id]} />
      <View style={{ height: 16 }} />
      {kind === "spouse" ? (
        <>
          <Text style={s.label}>Type d'union</Text>
          {UNION_KINDS.map(([v, label]) => (
            <Pressable key={v} onPress={() => setUnionKind(v)} style={{ paddingVertical: 8 }}>
              <Text style={{ fontFamily: unionKind === v ? fonts.uiSemi : fonts.ui, color: unionKind === v ? colors.indigo700 : colors.indigo900 }}>{label}</Text>
            </Pressable>
          ))}
          <Field label="Rang (optionnel)" value={rank} onChangeText={(v) => setRank(v.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" />
        </>
      ) : (
        <>
          <Text style={s.label}>Type de filiation</Text>
          {LINK_KINDS.map(([v, label]) => (
            <Pressable key={v} onPress={() => setLinkKind(v)} style={{ paddingVertical: 8 }}>
              <Text style={{ fontFamily: linkKind === v ? fonts.uiSemi : fonts.ui, color: linkKind === v ? colors.indigo700 : colors.indigo900 }}>{label}</Text>
            </Pressable>
          ))}
        </>
      )}
      <View style={{ height: 12 }} />
      <Button title={busy ? "Envoi en cours…" : "Relier cette personne"} onPress={link} disabled={busy || !other} />
    </ScrollView>
  );
}
