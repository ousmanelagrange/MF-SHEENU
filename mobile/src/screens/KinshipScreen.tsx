import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { Avatar, PersonRow, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { Kinship, PersonSummary } from "../types";

export function KinshipScreen({
  mePersonId,
  onOpenPerson,
}: {
  mePersonId: string | null;
  onOpenPerson: (id: string) => void;
}) {
  const [from, setFrom] = useState<string | undefined>(mePersonId ?? undefined);
  const [to, setTo] = useState<string | undefined>(undefined);
  const [fromPerson, setFromPerson] = useState<PersonSummary | null>(null);
  const [toPerson, setToPerson] = useState<PersonSummary | null>(null);
  const [q, setQ] = useState("");
  const [target, setTarget] = useState<"from" | "to">("to");
  const [hits, setHits] = useState<PersonSummary[]>([]);
  const [result, setResult] = useState<Kinship | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mePersonId) return;
    void api<{ items: PersonSummary[] }>("/persons", { query: { limit: 200 } }).then((r) => {
      const mine = r.items.find((p) => p.id === mePersonId) ?? null;
      if (mine) setFromPerson(mine);
    }).catch(() => undefined);
  }, [mePersonId]);

  useEffect(() => {
    if (!q.trim()) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      void api<{ items: PersonSummary[] }>("/persons", { query: { q, limit: 10, sort: "precedence" } })
        .then((r) => setHits(r.items))
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setResult(null);
    setError(null);
    if (!from || !to) return;
    setLoading(true);
    api<Kinship>("/kinship", { query: { from, to } })
      .then(setResult)
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [from, to]);

  const pick = (p: PersonSummary) => {
    if (target === "from") {
      setFrom(p.id);
      setFromPerson(p);
    } else {
      setTo(p.id);
      setToPerson(p);
    }
    setQ("");
    setHits([]);
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
    setFromPerson(toPerson);
    setToPerson(fromPerson);
  };

  const fromName = result?.path?.[0]?.first_name ?? fromPerson?.first_name ?? "la première personne";
  const toName = result?.path?.[result.path.length - 1]?.first_name ?? toPerson?.first_name ?? "la seconde personne";

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={{ padding: 20, gap: 10 }}>
        <Text style={s.h1}>Lien de parenté</Text>
        <Text style={s.lead}>Choisissez deux personnes : Sheenu trouve l'ancêtre commun et nomme le lien.</Text>

        <Text style={s.label}>Choisir pour</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <ButtonLike label={`De : ${fromPerson?.display_name ?? "Choisir"}`} active={target === "from"} onPress={() => setTarget("from")} />
          </View>
          <View style={{ flex: 1 }}>
            <ButtonLike label={`Vers : ${toPerson?.display_name ?? "Choisir"}`} active={target === "to"} onPress={() => setTarget("to")} />
          </View>
        </View>
        <Pressable onPress={swap} style={{ alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo700 }}>Inverser</Text>
        </Pressable>

        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Rechercher une personne"
          placeholderTextColor={colors.muted}
          style={s.input}
        />
      </View>

      {hits.map((p) => (
        <PersonRow key={p.id} person={p} meta={p.generation ? `G${p.generation}` : undefined} onPress={() => pick(p)} />
      ))}

      {loading && <ActivityIndicator style={{ marginTop: 24 }} />}
      {error && <Text style={[s.error, { paddingHorizontal: 20 }]}>{error}</Text>}
      {result && (
        <View style={{ padding: 20, gap: 12 }}>
          {result.related ? (
            <>
              <Text style={{ fontFamily: fonts.name, fontSize: 24, color: colors.indigo900 }}>
                {result.relation_type === "self"
                  ? "C'est la même personne."
                  : result.label
                    ? result.label.charAt(0).toUpperCase() + result.label.slice(1)
                    : "Lien trouvé"}
              </Text>
              {result.relation_type !== "self" && (
                <Text style={s.lead}>
                  C'est ce que {toName} est pour {fromName}
                  {result.distance_from != null && result.distance_to != null
                    ? `, à ${result.distance_from + result.distance_to} degrés par l'ancêtre commun.`
                    : "."}
                </Text>
              )}
              <View style={{ gap: 8, marginTop: 8 }}>
                {result.path.map((p, i) => (
                  <Pressable key={`${p.id}-${i}`} onPress={() => onOpenPerson(p.id)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    {i > 0 && <Text style={{ color: colors.muted, width: 14 }}>›</Text>}
                    <Avatar person={p} size={28} />
                    <Text style={{ fontFamily: fonts.uiMedium, color: p.id === result.common_ancestor_id ? colors.brass : colors.indigo900, flex: 1 }}>
                      {p.display_name}
                    </Text>
                    {p.id === result.common_ancestor_id && <Text style={{ color: colors.brass, fontFamily: fonts.uiMedium }}>ancêtre commun</Text>}
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <Text style={s.lead}>Aucun lien trouvé dans l'arbre entre ces deux personnes. Il manque peut-être un parent ou une union.</Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function ButtonLike({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: active ? colors.indigo700 : colors.line,
        backgroundColor: active ? colors.indigo50 : colors.white,
      }}
    >
      <Text numberOfLines={1} style={{ fontFamily: fonts.uiMedium, color: colors.indigo900 }}>
        {label}
      </Text>
    </Pressable>
  );
}
