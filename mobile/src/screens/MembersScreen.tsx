import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, Share, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { Button, Field, PersonRow, s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { Invitation, JoinLinkOut, Member, PersonSummary } from "../types";
import { ROLE_LABELS } from "../types";

export function MembersScreen({ canManage, isAdmin }: { canManage: boolean; isAdmin: boolean }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [joinLink, setJoinLink] = useState<JoinLinkOut | null>(null);
  const [createdShare, setCreatedShare] = useState<string | null>(null);
  const [inviteNote, setInviteNote] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [personQuery, setPersonQuery] = useState("");
  const [personHits, setPersonHits] = useState<PersonSummary[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [m, i, j] = await Promise.all([
      api<Member[]>("/members").catch(() => []),
      api<Invitation[]>("/invitations").catch(() => []),
      api<JoinLinkOut>("/join-link").catch(() => null),
    ]);
    setMembers(m);
    setInvites(i);
    setJoinLink(j);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!personQuery.trim()) {
      setPersonHits([]);
      return;
    }
    const t = setTimeout(() => {
      void api<{ items: PersonSummary[] }>("/persons", { query: { q: personQuery, limit: 8 } })
        .then((r) => setPersonHits(r.items))
        .catch(() => setPersonHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [personQuery]);

  const createInvite = async () => {
    setBusy(true);
    try {
      const r = await api<{ share_text: string }>("/invitations", {
        method: "POST",
        body: { person_id: selectedPerson?.id ?? null, role: inviteRole, note: inviteNote || null },
      });
      setCreatedShare(r.share_text);
      setInviteNote("");
      setSelectedPerson(null);
      setPersonQuery("");
      await load();
    } catch (e) {
      Alert.alert("Invitation", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revokeInvite = async (id: string) => {
    try {
      await api(`/invitations/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      Alert.alert("Invitation", (e as Error).message);
    }
  };

  const createJoinLink = async () => {
    setBusy(true);
    try {
      const r = await api<JoinLinkOut>("/join-link", { method: "POST" });
      setJoinLink(r);
      if (r.share_text) setCreatedShare(r.share_text);
    } catch (e) {
      Alert.alert("Lien", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const disableJoinLink = async () => {
    try {
      await api("/join-link", { method: "DELETE" });
      await load();
    } catch (e) {
      Alert.alert("Lien", (e as Error).message);
    }
  };

  const shareText = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch {
      return;
    }
  };

  const pending = invites.filter((i) => !i.used_at && new Date(i.expires_at) > new Date());

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Text style={s.h1}>Membres</Text>
      <Text style={[s.lead, { marginTop: 6, marginBottom: 16 }]}>
        Comptes inscrits, invitations personnelles et lien de rattachement.
      </Text>

      {members.map((m) => (
        <View key={m.id} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 14, marginBottom: 10 }}>
          <Text style={{ fontFamily: fonts.name, fontSize: 17, color: colors.indigo900 }}>{m.full_name}</Text>
          <Text style={s.sub}>{[m.email ?? m.phone ?? "", ROLE_LABELS[m.role] ?? m.role].filter(Boolean).join(" · ")}</Text>
          <Text style={s.sub}>Depuis le {new Date(m.joined_at).toLocaleDateString("fr-FR")}</Text>
        </View>
      ))}

      {canManage && (
        <>
          <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Inviter quelqu'un</Text>
          <Field label="Note (optionnelle)" value={inviteNote} onChangeText={setInviteNote} placeholder="Tonton Issa, Douala" />
          {isAdmin && (
            <>
              <Text style={s.label}>Rôle</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                {["member", "branch_head", "admin"].map((r) => (
                  <Text
                    key={r}
                    onPress={() => setInviteRole(r)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 6,
                      overflow: "hidden",
                      borderWidth: 1,
                      borderColor: inviteRole === r ? colors.indigo700 : colors.line,
                      backgroundColor: inviteRole === r ? colors.indigo50 : colors.white,
                      fontFamily: fonts.uiMedium,
                      color: colors.indigo900,
                    }}
                  >
                    {ROLE_LABELS[r] ?? r}
                  </Text>
                ))}
              </View>
            </>
          )}
          <Field label="Relier à une fiche existante (optionnel)" value={personQuery} onChangeText={setPersonQuery} placeholder="Rechercher une personne" />
          {selectedPerson && (
            <Text style={[s.sub, { marginBottom: 8 }]}>Fiche choisie : {selectedPerson.display_name}</Text>
          )}
          {personHits.map((p) => (
            <PersonRow key={p.id} person={p} onPress={() => { setSelectedPerson(p); setPersonQuery(p.display_name); setPersonHits([]); }} />
          ))}
          <View style={{ marginTop: 8 }}>
            <Button title={busy ? "Création…" : "Créer le lien d'invitation"} onPress={createInvite} disabled={busy} />
          </View>

          {createdShare && (
            <View style={{ marginTop: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 14, gap: 10 }}>
              <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo900 }}>Message à partager</Text>
              <Text style={s.lead}>{createdShare}</Text>
              <Button title="Partager" onPress={() => shareText(createdShare)} />
              <Button title="Fermer" kind="ghost" onPress={() => setCreatedShare(null)} />
            </View>
          )}

          <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Invitations en attente</Text>
          {pending.length === 0 && <Text style={s.lead}>Aucune invitation en attente.</Text>}
          {pending.map((inv) => (
            <View key={inv.id} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 14, marginBottom: 10 }}>
              <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900 }}>{inv.note || "Invitation"}</Text>
              <Text style={s.sub}>{ROLE_LABELS[inv.role] ?? inv.role} · expire le {new Date(inv.expires_at).toLocaleDateString("fr-FR")}</Text>
              <View style={{ marginTop: 8 }}>
                <Button title="Annuler" kind="ghost" onPress={() => revokeInvite(inv.id)} />
              </View>
            </View>
          ))}

          {isAdmin && (
            <>
              <Text style={[s.section, { paddingHorizontal: 0, marginTop: 8 }]}>Lien de rattachement</Text>
              <Text style={[s.lead, { marginBottom: 10 }]}>
                Un seul lien pour toute la famille, à poster dans le groupe WhatsApp.
                {joinLink?.active && joinLink.created_at ? ` Actif depuis le ${new Date(joinLink.created_at).toLocaleDateString("fr-FR")}.` : ""}
              </Text>
              <View style={{ gap: 10 }}>
                <Button title={joinLink?.active ? "Remplacer le lien" : "Créer le lien"} onPress={createJoinLink} disabled={busy} />
                {joinLink?.active && <Button title="Désactiver" kind="ghost" onPress={disableJoinLink} />}
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}
