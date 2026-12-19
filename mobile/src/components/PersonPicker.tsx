import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { api, ApiError } from "../api";
import { searchOffline } from "../offline";
import { PersonRow, s } from "./ui";
import { colors, fonts } from "../theme";
import type { PersonSummary } from "../types";

export function PersonPicker({
  value,
  onChange,
  exclude = [],
  placeholder = "Rechercher une personne",
}: {
  value?: string | null;
  onChange: (id: string | undefined) => void;
  exclude?: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PersonSummary[] | null>(null);
  const [selected, setSelected] = useState<PersonSummary | null>(null);

  useEffect(() => {
    if (!value) {
      setSelected(null);
      return;
    }
    void api<PersonSummary>(`/persons/${value}`).then(setSelected).catch(() => setSelected(null));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      void api<{ items: PersonSummary[] }>("/persons", { query: { q, limit: 50, sort: "precedence" } })
        .then((r) => setItems(r.items))
        .catch(async (e) => {
          const local = e instanceof ApiError && e.code === "offline" ? await searchOffline(q, 0, 50) : null;
          setItems(local?.items ?? []);
        });
    }, 200);
    return () => clearTimeout(id);
  }, [q, open]);

  const choose = (p: PersonSummary) => {
    onChange(p.id);
    setSelected(p);
    setOpen(false);
    setQ("");
  };

  return (
    <>
      <Pressable onPress={() => { setItems(null); setOpen(true); }} style={[s.input, { justifyContent: "center" }]}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 16, color: selected ? colors.indigo900 : colors.muted }}>
          {selected ? selected.display_name : placeholder}
        </Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.cotton }}>
          <View style={{ padding: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white }}>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Nom, surnom ou traditional name"
              placeholderTextColor={colors.muted}
              autoFocus
              style={s.input}
            />
            <Pressable onPress={() => setOpen(false)} accessibilityRole="button">
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>Fermer</Text>
            </Pressable>
          </View>
          {!items ? (
            <ActivityIndicator style={{ marginTop: 24 }} />
          ) : (
            <FlatList
              data={items.filter((p) => !exclude.includes(p.id))}
              keyExtractor={(p) => p.id}
              renderItem={({ item }) => <PersonRow person={item} onPress={() => choose(item)} />}
              ListEmptyComponent={<Text style={[s.lead, { padding: 20 }]}>Aucune personne trouvée.</Text>}
            />
          )}
        </View>
      </Modal>
    </>
  );
}
