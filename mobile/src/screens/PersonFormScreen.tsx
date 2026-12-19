import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Pressable, Text, View } from "react-native";
import { api } from "../api";
import { Button, Field, s } from "../components/ui";
import { submitOrPropose, tellProposal } from "../proposals";
import { colors, fonts } from "../theme";
import type { PersonDetail, PersonOut, Sex } from "../types";

type Params = { id?: string; parentId?: string; parent2Id?: string; spouseId?: string; childId?: string };

export function PersonFormScreen({
  params = {},
  onDone,
}: {
  params?: Params;
  onDone: (id: string) => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [traditionalName, setTraditionalName] = useState("");
  const [nickname, setNickname] = useState("");
  const [sex, setSex] = useState<Sex>("U");
  const [birthYear, setBirthYear] = useState("");
  const [deathYear, setDeathYear] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [village, setVillage] = useState("");
  const [country, setCountry] = useState("");
  const [biography, setBiography] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [living, setLiving] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!params.id);
  const [canEdit, setCanEdit] = useState(true);

  useEffect(() => {
    if (!params.id) return;
    void api<PersonDetail>(`/persons/${params.id}`)
      .then((p) => {
        setFirstName(p.first_name ?? "");
        setLastName(p.last_name ?? "");
        setTraditionalName(p.traditional_name ?? "");
        setNickname(p.nickname ?? "");
        setSex(p.sex);
        setBirthYear(p.birth_year ? String(p.birth_year) : "");
        setDeathYear(p.death_year ? String(p.death_year) : "");
        setBirthPlace(p.birth_place ?? "");
        setVillage(p.village ?? "");
        setCountry(p.country ?? "");
        setBiography(p.biography ?? "");
        setPhone(p.phone ?? "");
        setEmail(p.email ?? "");
        setLiving(p.is_living);
        setCanEdit(p.can_edit);
      })
      .catch((e) => Alert.alert("Fiche", (e as Error).message))
      .finally(() => setLoading(false));
  }, [params.id]);

  const submit = useCallback(async () => {
    setBusy(true);
    try {
      const fields = {
        first_name: firstName.trim(),
        last_name: lastName.trim() || null,
        traditional_name: traditionalName.trim() || null,
        nickname: nickname.trim() || null,
        sex,
        birth_year: birthYear ? Number(birthYear) : null,
        death_year: deathYear ? Number(deathYear) : null,
        birth_place: birthPlace.trim() || null,
        village: village.trim() || null,
        country: country.trim() || null,
        biography: biography.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        is_living: living,
      };
      let id = params.id;
      if (id) {
        const outcome = await submitOrPropose(
          () => api<PersonOut>(`/persons/${id}`, { method: "PATCH", body: fields }),
          "update_person",
          { person_id: id, changes: fields },
        );
        tellProposal(outcome, "Fiche mise à jour.");
        if (outcome.status !== "cancelled") onDone(id);
      } else {
        const body = {
          ...fields,
          parent_ids: [params.parentId, params.parent2Id].filter(Boolean) as string[],
          child_ids: params.childId ? [params.childId] : [],
          spouse_id: params.spouseId ?? null,
          union_kind: params.spouseId ? "customary" : undefined,
        };
        const outcome = await submitOrPropose(
          () => api<PersonOut>("/persons", { method: "POST", body }),
          "create_person",
          body,
        );
        tellProposal(outcome, "Fiche créée.");
        if (outcome.status === "done" && outcome.result) onDone((outcome.result as PersonOut).id);
      }
    } catch (e) {
      Alert.alert("Enregistrement impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [biography, birthPlace, birthYear, country, deathYear, email, firstName, living, lastName, nickname, onDone, params.childId, params.id, params.parent2Id, params.parentId, params.spouseId, phone, sex, traditionalName, village]);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>{params.id ? "Modifier la fiche" : "Nouvelle personne"}</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>
        {params.id
          ? canEdit
            ? "Les changements sont enregistrés directement dans votre périmètre."
            : "Vos changements seront proposés au responsable de branche."
          : "Ajoutez les informations essentielles. La fiche pourra être complétée ensuite."}
      </Text>
      <Field label="Prénom" value={firstName} onChangeText={setFirstName} />
      <Field label="Nom" value={lastName} onChangeText={setLastName} />
      <Field label="Nom traditionnel" value={traditionalName} onChangeText={setTraditionalName} />
      <Field label="Surnom" value={nickname} onChangeText={setNickname} />
      <Text style={s.label}>Sexe</Text>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
        {(["M", "F", "U"] as Sex[]).map((value) => (
          <View key={value} style={{ flex: 1 }}>
            <Button title={value === "M" ? "Homme" : value === "F" ? "Femme" : "Non précisé"} kind={sex === value ? "primary" : "ghost"} onPress={() => setSex(value)} />
          </View>
        ))}
      </View>
      <Field label="Année de naissance" value={birthYear} onChangeText={(v) => setBirthYear(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
      <Field label="Année de décès" value={deathYear} onChangeText={(v) => setDeathYear(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
      <Field label="Lieu de naissance" value={birthPlace} onChangeText={setBirthPlace} />
      <Field label="Village" value={village} onChangeText={setVillage} />
      <Field label="Pays" value={country} onChangeText={setCountry} />
      <Field label="Histoire" value={biography} onChangeText={setBiography} multiline style={{ minHeight: 110, textAlignVertical: "top" }} />
      <Field label="Téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Courriel" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Pressable onPress={() => setLiving((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: colors.indigo700, backgroundColor: living ? colors.indigo700 : colors.white, alignItems: "center", justifyContent: "center" }}>
          {living && <Text style={{ color: colors.white, fontFamily: fonts.uiSemi }}>✓</Text>}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: 15, color: colors.indigo900 }}>Personne vivante</Text>
      </Pressable>
      {busy && <ActivityIndicator style={{ marginVertical: 10 }} />}
      <Button title={busy ? "Enregistrement…" : params.id ? "Enregistrer" : "Créer la fiche"} onPress={submit} disabled={busy || !firstName.trim()} />
    </ScrollView>
  );
}
