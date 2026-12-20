// L'onglet « Plus » : tableau de bord (résumé web) puis les accès aux autres modules.

import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../api";
import { ROLE_LABELS, type MyFamily, type PersonContribution, type PersonDetail, type Stats } from "../types";
import { colors, fonts } from "../theme";
import { s } from "../components/ui";

type Birthday = { person: { id: string; display_name: string }; date: string; in_days: number; age: number | null };
type Digest = { text: string; share_link: string };

function when(b: Birthday) {
  if (b.in_days === 0) return "aujourd'hui";
  if (b.in_days === 1) return "demain";
  return new Date(b.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
function money(n: number, currency: string) {
  return `${Math.round(n).toLocaleString("fr-FR")} ${currency}`;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 }}>
      <Text style={s.section}>{title}</Text>
      <View style={{ gap: 8 }}>{children}</View>
    </View>
  );
}
function Row({ label, sub, onPress }: { label: string; sub?: string; onPress?: () => void }) {
  const body = (
    <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: 15, color: colors.indigo900 }}>{label}</Text>
      {!!sub && <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: colors.muted, marginTop: 2 }}>{sub}</Text>}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{body}</Pressable> : body;
}
function LinkRow({ label, onPress, badge }: { label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white }}>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: 15, color: colors.indigo900 }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {!!badge && badge > 0 && <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.brass, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}><Text style={{ color: colors.white, fontSize: 11, fontFamily: fonts.uiSemi }}>{badge}</Text></View>}
        <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
      </View>
    </Pressable>
  );
}

export function MoreScreen({
  family,
  unread,
  waiting,
  onOpenPerson,
  nav,
  onLogout,
}: {
  family: MyFamily | null;
  unread: number;
  waiting: number;
  onOpenPerson: (id: string) => void;
  nav: { navigate: (...args: any[]) => void };
  onLogout: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<Stats | null>(null);
  const [me, setMe] = useState<PersonDetail | null>(null);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [myContribs, setMyContribs] = useState<PersonContribution[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const personId = family?.person_id;
  const load = useCallback(async () => {
    const tasks: Promise<unknown>[] = [api<Stats>("/stats").then(setStats).catch(() => undefined)];
    tasks.push(api<Digest>("/digest?days=7").then(setDigest).catch(() => undefined));
    tasks.push(api<Birthday[]>("/birthdays?days=14").then(setBirthdays).catch(() => undefined));
    if (personId) {
      tasks.push(api<PersonDetail>(`/persons/${personId}`).then(setMe).catch(() => undefined));
      tasks.push(api<PersonContribution[]>(`/contributions/persons/${personId}`).then((all) => setMyContribs(all.filter((i) => i.event.status === "open"))).catch(() => undefined));
    }
    await Promise.all(tasks);
  }, [personId]);

  useEffect(() => { void load(); }, [load]);
  const refresh = async () => { setRefreshing(true); await load().finally(() => setRefreshing(false)); };

  const confirmLogout = () => {
    Alert.alert("Se déconnecter", "Voulez-vous vous déconnecter de cet appareil ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Se déconnecter", style: "destructive", onPress: onLogout },
    ]);
  };

  const isAdmin = family?.role === "admin";
  const canManageMembers = isAdmin || family?.role === "branch_head";

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 40 + Math.max(insets.bottom, 8) }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.indigo700} />}>
      <Text style={[s.lead, { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 }]}>
        {family?.name}, {ROLE_LABELS[family?.role ?? "member"]?.toLowerCase()}
      </Text>

      {stats && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, paddingVertical: 8, gap: 10 }}>
          {[["Personnes", stats.persons], ["Générations", stats.generations], ["Vivants", stats.living], ["Membres", stats.members]].map(([label, value]) => (
            <View key={String(label)} style={{ minWidth: 72, flexGrow: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12 }}>
              <Text style={{ fontFamily: fonts.name, fontSize: 22, color: colors.indigo900 }}>{value as number}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: colors.muted, marginTop: 2 }}>{label as string}</Text>
            </View>
          ))}
        </View>
      )}

      <Section title="Ma place dans la famille">
        {me ? (
          <>
            <Row label={me.display_name} sub="Ma fiche" onPress={() => onOpenPerson(me.id)} />
            {me.parents.map((p) => <Row key={p.relation_id} label={p.person.display_name} sub={p.person.sex === "F" ? "Mère" : "Père"} onPress={() => onOpenPerson(p.person.id)} />)}
            {me.parents.length === 0 && <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>Vos parents ne sont pas encore rattachés.</Text>}
          </>
        ) : (
          <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>Votre compte n'est pas relié à une fiche.</Text>
        )}
        {myContribs.length > 0 && (
          <View style={{ marginTop: 8, gap: 8 }}>
            <Text style={{ fontFamily: fonts.uiSemi, fontSize: 13, color: colors.indigo700 }}>Mes cotisations en cours</Text>
            {myContribs.slice(0, 5).map((i) => (
              <Row key={i.event.id} label={i.event.title} sub={`${money(i.paid, i.event.currency)} payés sur ${money(i.amount, i.event.currency)}`} onPress={() => nav.navigate("Event", { id: i.event.id })} />
            ))}
          </View>
        )}
      </Section>

      <Section title="Les nouvelles de la semaine">
        {digest ? (
          <>
            <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: colors.indigo900 }}>{digest.text}</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6, flexWrap: "wrap" }}>
              <Pressable onPress={() => Linking.openURL(digest.share_link)} style={[s.secondaryBtn, { paddingVertical: 8 }]}><Text style={s.secondaryBtnText}>Partager WhatsApp</Text></Pressable>
              <Pressable onPress={() => Share.share({ message: digest.text })} style={[s.secondaryBtn, { paddingVertical: 8 }]}><Text style={s.secondaryBtnText}>Partager</Text></Pressable>
            </View>
          </>
        ) : (
          <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>Aucun résumé pour le moment.</Text>
        )}
      </Section>

      <Section title="Anniversaires à venir">
        {birthdays.length === 0 ? (
          <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>Aucun dans les 14 prochains jours.</Text>
        ) : (
          birthdays.slice(0, 8).map((b) => (
            <Row key={b.person.id} label={b.person.display_name} sub={`${when(b)}${b.age ? ` · ${b.age} ans` : ""}`} onPress={() => onOpenPerson(b.person.id)} />
          ))
        )}
      </Section>

      {stats && (
        <>
          <Section title="Personnes par génération">
            {Object.entries(stats.by_generation).sort((a,b)=>Number(a[0])-Number(b[0])).map(([g,n]) => {
              const max = Math.max(1, ...Object.values(stats.by_generation).map(Number));
              return (
                <View key={g} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ width: 92, fontFamily: fonts.ui, fontSize: 13, color: colors.muted }}>Gén. {g}</Text>
                  <View style={{ flex: 1, height: 8, backgroundColor: colors.indigo50, borderRadius: 4, overflow: "hidden" }}>
                    <View style={{ width: `${(Number(n)/max)*100}%`, height: 8, backgroundColor: colors.indigo700 }} />
                  </View>
                  <Text style={{ width: 28, textAlign: "right", fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo900 }}>{n}</Text>
                </View>
              );
            })}
          </Section>
          <Section title="Où vit la famille">
            {Object.entries(stats.by_country).slice(0, 8).map(([c,n]) => (
              <View key={c} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ width: 110, fontFamily: fonts.ui, fontSize: 13, color: colors.muted }} numberOfLines={1}>{c}</Text>
                <View style={{ flex: 1, height: 8, backgroundColor: colors.indigo50, borderRadius: 4, overflow: "hidden" }}>
                  <View style={{ width: `${(Number(n)/Math.max(1,stats.persons))*100}%`, height: 8, backgroundColor: colors.brass }} />
                </View>
                <Text style={{ width: 28, textAlign: "right", fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo900 }}>{n}</Text>
              </View>
            ))}
          </Section>
        </>
      )}

      <View style={{ marginTop: 8 }}>
        <LinkRow label="Notifications" badge={unread} onPress={() => nav.navigate("Notifications")} />
        <LinkRow label="Demandes en attente" badge={waiting} onPress={() => nav.navigate("Pending")} />
        <LinkRow label="Familles et demandes" onPress={() => nav.navigate("Families")} />
        <LinkRow label="Mon compte" onPress={() => nav.navigate("Account")} />
        <LinkRow label="Lien de parenté" onPress={() => nav.navigate("Kinship")} />
        <LinkRow label="Mémoire de la famille" onPress={() => nav.navigate("Memory")} />
        <LinkRow label="Diaspora" onPress={() => nav.navigate("Diaspora")} />
        <LinkRow label="Propositions à valider" onPress={() => nav.navigate("Proposals")} />
        {canManageMembers && <LinkRow label="Membres et invitations" onPress={() => nav.navigate("Members")} />}
        {isAdmin && <LinkRow label="Titres" onPress={() => nav.navigate("Titles")} />}
        {isAdmin && <LinkRow label="Données (import / export)" onPress={() => nav.navigate("Data")} />}
        {isAdmin && <LinkRow label="Journal d'activité" onPress={() => nav.navigate("Audit")} />}
      </View>

      <Pressable onPress={confirmLogout} style={{ padding: 20, marginTop: 8 }}>
        <Text style={{ fontFamily: fonts.uiMedium, color: colors.danger, fontSize: 15 }}>Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}
