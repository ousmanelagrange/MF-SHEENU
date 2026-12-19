import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Pressable, Text, View } from "react-native";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { api, uploadMedia } from "../api";
import { PersonPicker } from "../components/PersonPicker";
import { Button, Field, PersonRow, s } from "../components/ui";
import { pickAudios, type PickedAudio } from "../pickAudios";
import { colors, fonts } from "../theme";
import type { PersonSummary } from "../types";

export function NarrativeFormScreen({ onDone }: { onDone: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("");
  const [tellerId, setTellerId] = useState<string | undefined>();
  const [year, setYear] = useState("");
  const [era, setEra] = useState("");
  const [place, setPlace] = useState("");
  const [persons, setPersons] = useState<PersonSummary[]>([]);
  const [transcript, setTranscript] = useState("");
  const [files, setFiles] = useState<PickedAudio[]>([]);
  const [busy, setBusy] = useState(false);
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: "document" });
  const state = useAudioRecorderState(recorder);
  const [recording, setRecording] = useState(false);

  const choose = async () => {
    const picked = await pickAudios();
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
  };

  const record = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) return Alert.alert("Micro", "Autorisez Sheenu à enregistrer votre voix.");
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (e) {
      Alert.alert("Enregistrement impossible", (e as Error).message);
    }
  };

  const stop = async () => {
    await recorder.stop();
    setRecording(false);
    if (recorder.uri) {
      setFiles((prev) => [
        ...prev,
        { uri: recorder.uri!, name: `recit-${Date.now()}.m4a`, mimeType: "audio/mp4" },
      ]);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const media: { url: string; kind: "audio" | "video" }[] = [];
      for (const f of files) media.push(await uploadMedia(f));
      const n = await api<{ id: string }>("/narratives", {
        method: "POST",
        body: {
          title: title.trim(),
          language: language.trim() || null,
          teller_id: tellerId ?? null,
          year: year ? Number(year) : null,
          era: era.trim() || null,
          place: place.trim() || null,
          person_ids: persons.map((p) => p.id),
          media,
          media_url: media[0]?.url ?? null,
          media_kind: media[0]?.kind ?? null,
          transcript: transcript.trim() || null,
        },
      });
      onDone(n.id);
    } catch (e) {
      Alert.alert("Envoi impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Nouveau récit</Text>
      <Field label="Titre" value={title} onChangeText={setTitle} placeholder="L'arrivée de la reine à Foumban" />
      <Field label="Langue du récit" value={language} onChangeText={setLanguage} placeholder="Shüpamom (bamoun)" />
      <Text style={s.label}>Qui raconte</Text>
      <PersonPicker value={tellerId} onChange={setTellerId} placeholder="Le conteur ou la conteuse" />
      <View style={{ height: 16 }} />
      <Field label="Époque" value={era} onChangeText={setEra} placeholder="Sous le règne du roi Njoya" />
      <Field label="Année approximative" value={year} onChangeText={(v) => setYear(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
      <Field label="Lieu" value={place} onChangeText={setPlace} placeholder="Foumban" />
      <Text style={[s.label, { marginTop: 4 }]}>Enregistrements</Text>
      <Text style={[s.lead, { marginBottom: 10 }]}>
        Ajoutez plusieurs enregistrements : voix enregistrée ici, fichiers du téléphone, messages vocaux WhatsApp.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Button title="Choisir des fichiers" kind="ghost" onPress={choose} /></View>
        <View style={{ flex: 1 }}>
          <Button
            title={recording ? `Arrêter ${Math.round(state.durationMillis / 1000)}s` : "Enregistrer la voix"}
            kind={recording ? "primary" : "ghost"}
            onPress={recording ? stop : record}
            disabled={busy}
          />
        </View>
      </View>
      {files.length > 0 && (
        <View style={{ marginTop: 12, gap: 6 }}>
          {files.map((f, i) => (
            <View key={`${f.uri}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.white, borderRadius: 6, padding: 10 }}>
              <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: colors.indigo900, flex: 1 }} numberOfLines={1}>
                {i + 1}. {f.name || `Enregistrement ${i + 1}`}
              </Text>
              <Pressable onPress={() => setFiles((prev) => prev.filter((_, k) => k !== i))} accessibilityLabel="Retirer ce fichier">
                <Text style={{ fontFamily: fonts.uiSemi, color: colors.camwood }}>Retirer</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Text style={[s.label, { marginTop: 18 }]}>Personnes dont parle le récit</Text>
      <PersonPicker
        placeholder="Ajouter une personne"
        exclude={persons.map((p) => p.id)}
        onChange={(id) => {
          if (!id) return;
          void api<PersonSummary>(`/persons/${id}`).then((p) => setPersons((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p])));
        }}
      />
      {persons.length > 0 && (
        <View style={{ marginTop: 8 }}>
          {persons.map((p) => <PersonRow key={p.id} person={p} onPress={() => setPersons((prev) => prev.filter((x) => x.id !== p.id))} meta="Retirer" />)}
        </View>
      )}
      <View style={{ height: 10 }} />
      <Field label="Texte de départ (facultatif)" value={transcript} onChangeText={setTranscript} multiline style={{ minHeight: 140, textAlignVertical: "top" }} />
      {busy && <ActivityIndicator style={{ marginVertical: 10 }} />}
      <Button title={busy ? "Envoi en cours…" : "Enregistrer le récit"} onPress={save} disabled={busy || !title.trim()} />
    </ScrollView>
  );
}
