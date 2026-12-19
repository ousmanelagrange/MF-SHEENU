import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text } from "react-native";
import { api } from "../api";
import { Button, Field, s } from "../components/ui";
import { colors } from "../theme";

export function AlbumFormScreen({ onDone }: { onDone: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const a = await api<{ id: string }>("/albums", {
        method: "POST",
        body: {
          title: title.trim(),
          year: year ? Number(year) : null,
          description: description.trim() || null,
        },
      });
      onDone(a.id);
    } catch (e) {
      Alert.alert("Création impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Text style={s.h1}>Nouvel album</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>Rassemblez les photos d'un événement, d'un village ou d'une époque.</Text>
      <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Mariage de Mama Habiba, 1975" />
      <Field label="Année (optionnelle)" value={year} onChangeText={(v) => setYear(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
      <Field label="Description (optionnelle)" value={description} onChangeText={setDescription} multiline style={{ minHeight: 110, textAlignVertical: "top" }} />
      {busy && <ActivityIndicator style={{ marginVertical: 10 }} />}
      <Button title={busy ? "Création…" : "Créer l'album"} onPress={save} disabled={busy || !title.trim()} />
    </ScrollView>
  );
}
