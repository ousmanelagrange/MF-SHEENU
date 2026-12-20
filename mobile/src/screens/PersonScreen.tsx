// Fiche d'une personne : identité, lien avec moi, histoire, parents, conjoints, enfants, fratrie,
// et les actions de la version web (modifier, ajouter un proche, photo, titre, invitation, racine, archivage).

import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { api, ApiError, session, uploadPersonPhoto } from "../api";
import { personOffline } from "../offline";
import { Avatar, Button, PersonRow, TitleChip, lifeSpan, s } from "../components/ui";
import { pickImages } from "../pickImages";
import { submitOrPropose, tellProposal } from "../proposals";
import { colors, fonts } from "../theme";
import type { Kinship, PersonDetail } from "../types";

type Role = string | undefined;

export function PersonScreen({
  id,
  meId,
  role,
  rootId,
  onOpen,
  onEdit,
  onAddRelative,
  onTitle,
  onCenterTree,
  onRootChanged,
  onArchived,
}: {
  id: string;
  meId: string | null;
  role?: Role;
  rootId?: string | null;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onAddRelative: (id: string) => void;
  onTitle: (id: string) => void;
  onCenterTree: (id: string) => void;
  onRootChanged: (id: string) => void;
  onArchived: () => void;
}) {
  const [p, setP] = useState<PersonDetail | null>(null);
  const [kin, setKin] = useState<Kinship | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setP(null);
    setMissing(false);
    api<PersonDetail>(`/persons/${id}`)
      .then(setP)
      .catch(async (e) => {
        const local = e instanceof ApiError && e.code === "offline" ? await personOffline(id) : null;
        if (local) setP(local);
        else setMissing(true);
      });
    if (meId && meId !== id && session.family) {
      api<Kinship>("/kinship", { query: { to: id } })
        .then(setKin)
        .catch(() => null);
    }
  }, [id, meId]);
  useEffect(load, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const changePhoto = async () => {
    const assets = await pickImages(false);
    if (!assets.length) return;
    setBusy(true);
    try {
      await uploadPersonPhoto(id, assets[0]);
      load();
    } catch (e) {
      Alert.alert("Photo", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const invite = async () => {
    setBusy(true);
    try {
      const r = await api<{ share_text: string }>("/invitations", { method: "POST", body: { person_id: id } });
      Alert.alert("Invitation créée", r.share_text);
    } catch (e) {
      Alert.alert("Invitation impossible", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const makeRoot = async () => {
    try {
      await api("/families/current", { method: "PATCH", body: { root_person_id: id } });
      onRootChanged(id);
      Alert.alert("Racine mise à jour", `${p?.display_name ?? "Cette personne"} est désormais l'ancêtre racine.`);
    } catch (e) {
      Alert.alert("Racine", (e as Error).message);
    }
  };

  const archive = async () => {
    if (!p) return;
    const outcome = await submitOrPropose(() => api(`/persons/${p.id}`, { method: "DELETE" }), "archive_person", { person_id: p.id });
    tellProposal(outcome, "Fiche archivée.");
    if (outcome.status !== "cancelled") onArchived();
  };

  const removeLink = async (path: string, kind: "delete_parent_child" | "delete_union", linkId: string) => {
    try {
      const outcome = await submitOrPropose(
        () => api(path, { method: "DELETE" }),
        kind,
        kind === "delete_parent_child" ? { link_id: linkId } : { union_id: linkId },
      );
      tellProposal(outcome, "Lien retiré.");
      if (outcome.status !== "cancelled") load();
    } catch (e) {
      Alert.alert("Retrait impossible", (e as Error).message);
    }
  };

  if (missing) return <Text style={[s.lead, { padding: 24 }]}>Cette fiche n'est pas disponible sans connexion.</Text>;
  if (!p) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const isAdmin = role === "admin";
  const canInvite = isAdmin || role === "branch_head";
  const isRoot = rootId === p.id;
  const canWrite = p.can_edit;
  const linkMeta = (kind: string, sex: string) =>
    [sex === "F" ? "mère" : sex === "M" ? "père" : "parent", kind === "adoptive" ? "adoptif" : kind === "recognized" ? "reconnu" : null]
      .filter(Boolean)
      .join(" ");
  const unionMeta = (kind: string, rank: number | null) =>
    [rank ? (rank === 1 ? "1re union" : `${rank}e union`) : null, kind === "civil" ? "civile" : kind === "religious" ? "religieuse" : null]
      .filter(Boolean)
      .join(", ");

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 140 }}>
      <View style={{ alignItems: "center", padding: 24, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 8 }}>
        <Pressable onPress={canWrite ? changePhoto : undefined} accessibilityRole={canWrite ? "button" : undefined} accessibilityLabel="Changer la photo">
          <Avatar person={p} size={104} />
          {canWrite && <Text style={{ textAlign: "center", fontFamily: fonts.uiMedium, fontSize: 12, color: colors.indigo700 }}>Changer la photo</Text>}
        </Pressable>
        <Text style={[s.h1, { textAlign: "center" }]}>{p.display_name}</Text>
        <Text style={[s.lead, { textAlign: "center" }]}>
          {[p.traditional_name, lifeSpan(p), p.generation ? `génération ${p.generation}` : null].filter(Boolean).join(", ")}
        </Text>
        <View><TitleChip person={p} /></View>
        {kin?.label && (
          <Text style={{ fontFamily: fonts.ui, fontSize: 15, color: colors.indigo900 }}>
            Pour vous : <Text style={{ fontFamily: fonts.name }}>{kin.label}</Text>
          </Text>
        )}
        {p.phone && (
          <Pressable onPress={() => Linking.openURL(`tel:${p.phone}`)}>
            <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo500 }}>Appeler {p.phone}</Text>
          </Pressable>
        )}
        {busy && <ActivityIndicator />}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 16 }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Modifier" onPress={() => onEdit(p.id)} /></View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Ajouter un proche" kind="ghost" onPress={() => onAddRelative(p.id)} /></View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Centrer l'arbre" kind="ghost" onPress={() => onCenterTree(p.id)} /></View>
        {canInvite && !p.has_account && p.is_living && (
          <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Inviter sur Sheenu" kind="ghost" onPress={invite} /></View>
        )}
        {isAdmin && (
          <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Attribuer un titre" kind="ghost" onPress={() => onTitle(p.id)} /></View>
        )}
        {isAdmin && !isRoot && (
          <View style={{ flexGrow: 1, flexBasis: 150 }}><Button title="Définir comme racine" kind="ghost" onPress={makeRoot} /></View>
        )}
        {canWrite && !isRoot && (
          <View style={{ flexGrow: 1, flexBasis: 150 }}>
            <Button
              title="Archiver la fiche"
              kind="ghost"
              onPress={() => Alert.alert("Archiver cette fiche ?", "Elle disparaît de l'arbre mais reste dans l'historique.", [
                { text: "Annuler", style: "cancel" },
                { text: "Archiver", style: "destructive", onPress: archive },
              ])}
            />
          </View>
        )}
      </View>

      {p.biography && (
        <>
          <Text style={s.section}>Histoire</Text>
          <Text style={[s.lead, { paddingHorizontal: 20, color: colors.indigo900 }]}>{p.biography}</Text>
        </>
      )}

      {p.parents.length > 0 && <Text style={s.section}>Parents</Text>}
      {p.parents.map((r) => (
        <View key={r.relation_id}>
          <PersonRow person={r.person} meta={linkMeta(r.kind, r.person.sex)} onPress={() => onOpen(r.person.id)} />
          {canWrite && <Pressable onPress={() => removeLink(`/relations/parent-child/${r.relation_id}`, "delete_parent_child", r.relation_id)} style={{ paddingHorizontal: 20, paddingVertical: 6 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: colors.camwood }}>Retirer le lien</Text></Pressable>}
        </View>
      ))}

      {p.spouses.length > 0 && <Text style={s.section}>{p.spouses.length > 1 ? "Conjoints" : "Conjoint"}</Text>}
      {p.spouses.map((u) => (
        <View key={u.union_id}>
          <PersonRow person={u.person} meta={unionMeta(u.kind, u.rank)} onPress={() => onOpen(u.person.id)} />
          {canWrite && <Pressable onPress={() => removeLink(`/unions/${u.union_id}`, "delete_union", u.union_id)} style={{ paddingHorizontal: 20, paddingVertical: 6 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: colors.camwood }}>Retirer l'union</Text></Pressable>}
        </View>
      ))}

      {p.children.length > 0 && <Text style={s.section}>Enfants ({p.children.length})</Text>}
      {p.children.map((r) => (
        <View key={r.relation_id}>
          <PersonRow person={r.person} onPress={() => onOpen(r.person.id)} />
          {canWrite && <Pressable onPress={() => removeLink(`/relations/parent-child/${r.relation_id}`, "delete_parent_child", r.relation_id)} style={{ paddingHorizontal: 20, paddingVertical: 6 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: colors.camwood }}>Retirer le lien</Text></Pressable>}
        </View>
      ))}

      {p.siblings.length > 0 && <Text style={s.section}>Frères et sœurs ({p.siblings.length})</Text>}
      {p.siblings.map((x) => <PersonRow key={x.id} person={x} onPress={() => onOpen(x.id)} />)}
    </ScrollView>
  );
}
