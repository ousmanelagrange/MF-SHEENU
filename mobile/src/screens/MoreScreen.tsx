import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { s } from "../components/ui";
import { ROLE_LABELS, type MyFamily } from "../types";
import { colors, fonts } from "../theme";

function LinkRow({
  label,
  onPress,
  badge,
  icon,
}: {
  label: string;
  onPress: () => void;
  badge?: number;
  icon?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.white }}
    >
      {!!icon && <Text style={{ fontSize: 18 }}>{icon}</Text>}
      <Text style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: 15, color: colors.indigo900 }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {!!badge && badge > 0 && (
          <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.brass, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}>
            <Text style={{ color: colors.white, fontSize: 11, fontFamily: fonts.uiSemi }}>{badge}</Text>
          </View>
        )}
        <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
      </View>
    </Pressable>
  );
}

export function MoreScreen({
  family,
  unread,
  waiting,
  nav,
  onLogout,
}: {
  family: MyFamily | null;
  unread: number;
  waiting: number;
  nav: { navigate: (...args: any[]) => void };
  onLogout: () => void;
}) {
  const insets = useSafeAreaInsets();
  const confirmLogout = () => {
    Alert.alert("Se déconnecter", "Voulez-vous vous déconnecter de cet appareil ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Se déconnecter", style: "destructive", onPress: onLogout },
    ]);
  };
  const isAdmin = family?.role === "admin";
  const canManageMembers = isAdmin || family?.role === "branch_head";

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 40 + Math.max(insets.bottom, 8) }}>
      <Text style={[s.lead, { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }]}>
        {family?.name}, {ROLE_LABELS[family?.role ?? "member"]?.toLowerCase()}
      </Text>
      <View>
        <LinkRow label="Tableau de bord" icon="📊" onPress={() => nav.navigate("Dashboard")} />
        <LinkRow label="Notifications" icon="🔔" badge={unread} onPress={() => nav.navigate("Notifications")} />
        <LinkRow label="Demandes en attente" icon="⏳" badge={waiting} onPress={() => nav.navigate("Pending")} />
        <LinkRow label="Familles et demandes" icon="👨‍👩‍👧" onPress={() => nav.navigate("Families")} />
        <LinkRow label="Mon compte" icon="👤" onPress={() => nav.navigate("Account")} />
        <LinkRow label="Lien de parenté" icon="🔗" onPress={() => nav.navigate("Kinship")} />
        <LinkRow label="Mémoire de la famille" icon="📖" onPress={() => nav.navigate("Memory")} />
        <LinkRow label="Diaspora" icon="🌍" onPress={() => nav.navigate("Diaspora")} />
        <LinkRow label="Propositions à valider" icon="✅" onPress={() => nav.navigate("Proposals")} />
        {canManageMembers && <LinkRow label="Membres et invitations" icon="🧾" onPress={() => nav.navigate("Members")} />}
        {isAdmin && <LinkRow label="Titres" icon="🎖️" onPress={() => nav.navigate("Titles")} />}
        {isAdmin && <LinkRow label="Données (import / export)" icon="💾" onPress={() => nav.navigate("Data")} />}
        {isAdmin && <LinkRow label="Journal d'activité" icon="📜" onPress={() => nav.navigate("Audit")} />}
      </View>
      <Pressable onPress={confirmLogout} style={{ padding: 20, marginTop: 8 }}>
        <Text style={{ fontFamily: fonts.uiMedium, color: colors.danger, fontSize: 15 }}>Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}
