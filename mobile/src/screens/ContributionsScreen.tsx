// Collectes de la famille sur mobile : avancement de chacune et ma situation.

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { s } from "../components/ui";
import { money } from "../money";
import { colors, fonts } from "../theme";
import type { ContributionEvent } from "../types";

export function ProgressBar({ event }: { event: ContributionEvent }) {
  const target = event.target_amount || event.totals.due;
  const ratio = target ? Math.min(1, event.totals.collected / target) : 0;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.ui, color: colors.muted, fontSize: 13.5 }}>
        <Text style={{ fontFamily: fonts.name, color: colors.indigo900, fontSize: 16 }}>
          {money(event.totals.collected, event.currency)}
        </Text>
        {target ? `  sur ${money(target, event.currency)}, ${Math.round(ratio * 100)} %` : ""}
      </Text>
      <View style={{ height: 6, backgroundColor: colors.indigo100, borderRadius: 3, overflow: "hidden" }}>
        <View style={{ width: `${ratio * 100}%`, height: "100%", backgroundColor: colors.brass }} />
      </View>
    </View>
  );
}

export function ContributionsScreen({ onOpen, canManage }: { onOpen: (id: string) => void; canManage?: boolean }) {
  const [events, setEvents] = useState<ContributionEvent[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<ContributionEvent["kind"]>("mourning");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setEvents(await api<ContributionEvent[]>("/contributions/events"));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const e = await api<ContributionEvent>("/contributions/events", { method: "POST", body: { title: title.trim(), kind } });
      setTitle("");
      setKind("mourning");
      setShowCreate(false);
      await load();
      onOpen(e.id);
    } catch (err) {
      Alert.alert("Création impossible", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!events) return <ActivityIndicator style={{ marginTop: 40 }} />;
  const open = events.filter((e) => e.status === "open");
  const closed = events.filter((e) => e.status === "closed");

  return (
    <ScrollView
      style={{ backgroundColor: colors.cotton }}
      contentContainerStyle={{ paddingBottom: 140 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      {canManage && (
        <View style={{ padding: 16, gap: 10 }}>
          {!showCreate ? (
            <Pressable onPress={() => setShowCreate(true)} style={{ alignSelf: "flex-start", backgroundColor: colors.indigo700, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 }}>
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.white }}>Nouvelle collecte</Text>
            </Pressable>
          ) : (
            <View style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 14, gap: 10 }}>
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Nouvelle collecte</Text>
              <TextInput value={title} onChangeText={setTitle} placeholder="Intitulé (ex. Deuil de ...)" placeholderTextColor={colors.muted} style={s.input} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {([
                  ["fund", "Caisse / Fonds"],
                  ["regular", "Régulière"],
                  ["sickness", "Maladie"],
                  ["mourning", "Deuil"],
                  ["congress", "Congrès"],
                  ["meeting", "Réunion / Gouon"],
                  ["wedding", "Mariage"],
                  ["birth", "Naissance"],
                  ["project", "Projet"],
                  ["annual", "Annuelle"],
                  ["other", "Autre"],
                ] as const).map(([value, label]) => (
                  <Pressable key={value} onPress={() => setKind(value)} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: kind === value ? colors.indigo700 : colors.line, backgroundColor: kind === value ? colors.indigo50 : colors.white }}>
                    <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900, fontSize: 13 }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Pressable onPress={create} disabled={busy || !title.trim()} style={{ backgroundColor: colors.indigo700, paddingVertical: 12, borderRadius: 8, opacity: busy || !title.trim() ? 0.5 : 1, alignItems: "center" }}><Text style={{ fontFamily: fonts.uiSemi, color: colors.white }}>{busy ? "Création…" : "Créer"}</Text></Pressable></View>
                <View style={{ flex: 1 }}><Pressable onPress={() => setShowCreate(false)} style={{ borderWidth: 1, borderColor: colors.line, paddingVertical: 12, borderRadius: 8, alignItems: "center" }}><Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900 }}>Annuler</Text></Pressable></View>
              </View>
            </View>
          )}
        </View>
      )}
      {events.length === 0 && <Text style={[s.lead, { padding: 20 }]}>Aucune collecte pour l'instant.</Text>}
      {[
        ["En cours", open],
        ["Clôturées", closed],
      ].map(([title, list]) =>
        (list as ContributionEvent[]).length ? (
          <View key={title as string}>
            <Text style={s.section}>{title as string}</Text>
            {(list as ContributionEvent[]).map((e) => (
              <Pressable
                key={e.id}
                onPress={() => onOpen(e.id)}
                style={({ pressed }) => [
                  s.row,
                  { flexDirection: "column", alignItems: "stretch", gap: 10 },
                  pressed && { backgroundColor: colors.indigo50 },
                ]}
              >
                <View>
                  <Text style={[s.name, { fontSize: 17 }]}>{e.title}</Text>
                  {e.deadline && <Text style={s.sub}>Échéance le {new Date(e.deadline).toLocaleDateString("fr-FR")}</Text>}
                </View>
                <ProgressBar event={e} />
              </Pressable>
            ))}
          </View>
        ) : null,
      )}
    </ScrollView>
  );
}
