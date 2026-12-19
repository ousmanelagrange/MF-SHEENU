// Navigation une fois connecté : choix de la famille, puis cinq onglets
// (Fil, Personnes, Arbre, Cotisations, Plus). Fiches, publications, collectes, mémoire et
// propositions s'ouvrent par-dessus les onglets ; mémoire et propositions depuis « Plus ».

import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DefaultTheme, NavigationContainer, type NavigationProp } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, session } from "./api";
import {
  AccountIcon,
  AuditIcon,
  BellIcon,
  BookIcon,
  CrownIcon,
  DataIcon,
  DocIcon,
  FeedIcon,
  GlobeIcon,
  LinkIcon,
  LogoutIcon,
  MoreIcon,
  PeopleIcon,
  SwitchIcon,
  TreeIcon,
  WalletIcon,
} from "./components/icons";
import { OfflineBanner } from "./components/OfflineBanner";
import { s } from "./components/ui";
import { AccountScreen } from "./screens/AccountScreen";
import { AddRelativeScreen, type RelativeKind } from "./screens/AddRelativeScreen";
import { AlbumFormScreen } from "./screens/AlbumFormScreen";
import { AlbumScreen } from "./screens/AlbumScreen";
import { AuditScreen } from "./screens/AuditScreen";
import { ContributionsScreen } from "./screens/ContributionsScreen";
import { DataScreen } from "./screens/DataScreen";
import { EventScreen } from "./screens/EventScreen";
import { FamiliesScreen } from "./screens/FamiliesScreen";
import { DiasporaScreen } from "./screens/DiasporaScreen";
import { FeedScreen } from "./screens/FeedScreen";
import { GrantTitleScreen } from "./screens/GrantTitleScreen";
import { KinshipScreen } from "./screens/KinshipScreen";
import { MembersScreen } from "./screens/MembersScreen";
import { MemoryScreen } from "./screens/MemoryScreen";
import { NarrativeFormScreen } from "./screens/NarrativeFormScreen";
import { NarrativeScreen } from "./screens/NarrativeScreen";
import { NotificationsScreen } from "./screens/NotificationsScreen";
import { PendingScreen } from "./screens/PendingScreen";
import { PersonFormScreen } from "./screens/PersonFormScreen";
import { prefetch } from "./offline";
import { onOutbox, startSync } from "./sync";
import { PeopleScreen } from "./screens/PeopleScreen";
import { PersonScreen } from "./screens/PersonScreen";
import { PostScreen } from "./screens/PostScreen";
import { ProposalsScreen } from "./screens/ProposalsScreen";
import { TitlesScreen } from "./screens/TitlesScreen";
import { TreeScreen } from "./screens/TreeScreen";
import { colors, fonts } from "./theme";
import { ROLE_LABELS, type MyFamily } from "./types";

type RootRoutes = {
  Families: undefined;
  Main: undefined;
  Person: { id: string };
  PersonForm: { id?: string; parentId?: string; parent2Id?: string; spouseId?: string; childId?: string };
  Event: { id: string };
  Post: { id: string };
  Proposals: undefined;
  Memory: undefined;
  Narrative: { id: string };
  NarrativeForm: undefined;
  Album: { id: string };
  AlbumForm: undefined;
  AddRelative: { id: string };
  GrantTitle: { id: string };
  Notifications: undefined;
  Diaspora: undefined;
  Pending: undefined;
  Account: undefined;
  Kinship: undefined;
  Titles: undefined;
  Members: undefined;
  Audit: undefined;
  Data: undefined;
};
type Nav = NavigationProp<RootRoutes>;

const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator();

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.indigo700,
    background: colors.cotton,
    card: colors.white,
    text: colors.indigo900,
    border: colors.line,
  },
};
const headerTitleStyle = { fontFamily: fonts.name, fontSize: 18, color: colors.indigo900 };

function relationParams(kind: RelativeKind, id: string): RootRoutes["PersonForm"] {
  if (kind === "child") return { parentId: id };
  if (kind === "spouse") return { spouseId: id };
  return { childId: id };
}

export function AppNavigation({ onLogout }: { onLogout: () => void }) {
  const [family, setFamily] = useState<MyFamily | null>(null);
  const [toReview, setToReview] = useState(0);
  const [unread, setUnread] = useState(0);

  // Compteurs de l'onglet « Plus » : propositions à valider et notifications non lues,
  // relus chaque minute tant que l'application est ouverte.
  const refreshCounts = useCallback(() => {
    if (!family) return;
    api<{ to_review: number }>("/proposals/counts")
      .then((c) => setToReview(c.to_review))
      .catch(() => undefined);
    api<{ unread: number }>("/notifications")
      .then((n) => setUnread(n.unread))
      .catch(() => undefined);
  }, [family]);
  const markRead = useCallback(() => setUnread(0), []);
  const [waiting, setWaiting] = useState(0);

  // Synchronisation : la file d'envois repart au retour du réseau ; les données de lecture
  // sont préchargées pour la famille ouverte, pour fonctionner ensuite sans connexion.
  useEffect(() => startSync(), []);
  useEffect(() => onOutbox((q) => setWaiting(q.length)), []);
  useEffect(() => {
    if (family) void prefetch();
  }, [family]);
  useEffect(() => {
    refreshCounts();
    const id = setInterval(refreshCounts, 60_000);
    return () => clearInterval(id);
  }, [refreshCounts]);

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerTitleStyle, headerTintColor: colors.indigo700, headerShadowVisible: false }}>
        <Stack.Screen name="Families" options={{ title: "Vos familles" }}>
          {({ navigation }) => (
            <FamiliesScreen
              onLogout={onLogout}
              onPick={(f) => {
                setFamily(f);
                navigation.navigate("Main");
              }}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="Main" options={{ headerShown: false }}>
          {({ navigation }) => (
            <MainTabs
              family={family}
              toReview={toReview}
              unread={unread}
              waiting={waiting}
              nav={navigation as unknown as Nav}
              onLogout={onLogout}
              onRefreshCounts={refreshCounts}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="Event" options={{ title: "Collecte" }}>
          {({ route, navigation }) => (
            <EventScreen id={route.params.id} meId={family?.person_id ?? null} onOpenPerson={(id) => navigation.push("Person", { id })} />
          )}
        </Stack.Screen>
        <Stack.Screen name="Post" options={{ title: "Publication" }}>
          {({ route }) => <PostScreen id={route.params.id} />}
        </Stack.Screen>
        <Stack.Screen name="Memory" options={{ title: "Mémoire de la famille" }}>
          {({ navigation }) => (
            <MemoryScreen
              onOpenNarrative={(id) => navigation.push("Narrative", { id })}
              onOpenAlbum={(id) => navigation.push("Album", { id })}
              onNewNarrative={() => navigation.push("NarrativeForm")}
              onNewAlbum={() => navigation.push("AlbumForm")}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="NarrativeForm" options={{ title: "Nouveau récit" }}>
          {({ navigation }) => <NarrativeFormScreen onDone={(id) => navigation.replace("Narrative", { id })} />}
        </Stack.Screen>
        <Stack.Screen name="AlbumForm" options={{ title: "Nouvel album" }}>
          {({ navigation }) => <AlbumFormScreen onDone={(id) => navigation.replace("Album", { id })} />}
        </Stack.Screen>
        <Stack.Screen name="Narrative" options={{ title: "Récit" }}>
          {({ route, navigation }) => <NarrativeScreen id={route.params.id} onOpenPerson={(id) => navigation.push("Person", { id })} />}
        </Stack.Screen>
        <Stack.Screen name="Album" options={{ title: "Album" }}>
          {({ route }) => <AlbumScreen id={route.params.id} />}
        </Stack.Screen>
        <Stack.Screen name="Notifications" options={{ title: "Notifications" }}>
          {() => <NotificationsScreen onRead={markRead} />}
        </Stack.Screen>
        <Stack.Screen name="Pending" options={{ title: "Envois en attente" }}>
          {() => <PendingScreen />}
        </Stack.Screen>
        <Stack.Screen name="Diaspora" options={{ title: "La famille dans le monde" }}>
          {({ navigation }) => <DiasporaScreen onOpenPerson={(id) => navigation.push("Person", { id })} />}
        </Stack.Screen>
        <Stack.Screen name="Proposals" options={{ title: "Propositions" }}>
          {() => <ProposalsScreen />}
        </Stack.Screen>
        <Stack.Screen name="Account" options={{ title: "Mon compte" }}>
          {() => <AccountScreen onLogout={onLogout} />}
        </Stack.Screen>
        <Stack.Screen name="Kinship" options={{ title: "Lien de parenté" }}>
          {({ navigation }) => <KinshipScreen mePersonId={family?.person_id ?? null} onOpenPerson={(id) => navigation.push("Person", { id })} />}
        </Stack.Screen>
        <Stack.Screen name="Titles" options={{ title: "Titres" }}>
          {() => <TitlesScreen canManage={family?.role === "admin"} />}
        </Stack.Screen>
        <Stack.Screen name="Members" options={{ title: "Membres" }}>
          {() => <MembersScreen canManage={family?.role === "admin" || family?.role === "branch_head"} isAdmin={family?.role === "admin"} />}
        </Stack.Screen>
        <Stack.Screen name="Audit" options={{ title: "Journal" }}>
          {() => <AuditScreen />}
        </Stack.Screen>
        <Stack.Screen name="Data" options={{ title: "Données" }}>
          {() => <DataScreen />}
        </Stack.Screen>
        <Stack.Screen name="PersonForm" options={{ title: "Fiche personne" }}>
          {({ route, navigation }) => (
            <PersonFormScreen params={route.params} onDone={(id) => navigation.replace("Person", { id })} />
          )}
        </Stack.Screen>
        <Stack.Screen name="AddRelative" options={{ title: "Ajouter un proche" }}>
          {({ route, navigation }) => (
            <AddRelativeScreen
              id={route.params.id}
              onDone={() => navigation.goBack()}
              onCreate={(kind) => {
                const p = relationParams(kind, route.params.id);
                navigation.push("PersonForm", p);
              }}
            />
          )}
        </Stack.Screen>
        <Stack.Screen name="GrantTitle" options={{ title: "Attribuer un titre" }}>
          {({ route, navigation }) => <GrantTitleScreen id={route.params.id} onDone={() => navigation.goBack()} />}
        </Stack.Screen>
        <Stack.Screen name="Person" options={{ title: "" }}>
          {({ route, navigation }) => (
            <PersonScreen
              id={route.params.id}
              meId={family?.person_id ?? null}
              role={family?.role}
              rootId={family?.root_person_id ?? null}
              onOpen={(id) => navigation.push("Person", { id })}
              onEdit={(id) => navigation.push("PersonForm", { id })}
              onAddRelative={(id) => navigation.push("AddRelative", { id })}
              onTitle={(id) => navigation.push("GrantTitle", { id })}
              onCenterTree={(id) => navigation.navigate("Main", { screen: "Arbre", params: { focus: id } } as never)}
              onRootChanged={(id) => setFamily((f) => (f ? { ...f, root_person_id: id } : f))}
              onArchived={() => navigation.goBack()}
            />
          )}
        </Stack.Screen>
      </Stack.Navigator>
      <OfflineBanner />
    </NavigationContainer>
  );
}

function MainTabs({
  family,
  toReview,
  unread,
  waiting,
  nav,
  onLogout,
  onRefreshCounts,
}: {
  family: MyFamily | null;
  toReview: number;
  unread: number;
  waiting: number;
  nav: Nav;
  onLogout: () => void;
  onRefreshCounts: () => void;
}) {
  const insets = useSafeAreaInsets();
  const open = (id: string) => nav.navigate("Person", { id });
  const confirmLogout = () => {
    Alert.alert("Se déconnecter", "Voulez-vous vous déconnecter de cet appareil ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Se déconnecter", style: "destructive", onPress: onLogout },
    ]);
  };
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerTitleStyle,
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.indigo700,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.uiSemi, fontSize: 11.5, lineHeight: 15 },
        tabBarItemStyle: { paddingVertical: 4 },
        tabBarHideOnKeyboard: true,
        tabBarStyle:
          Platform.OS === "web"
            ? { height: 68, paddingBottom: 8, paddingTop: 8, borderTopColor: colors.line }
            : { height: 62 + Math.max(insets.bottom, 10), paddingBottom: Math.max(insets.bottom, 10), paddingTop: 8, borderTopColor: colors.line },
        headerRight: () =>
          route.name !== "Plus" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              onPress={() => nav.navigate("Notifications")}
              style={{ paddingHorizontal: 14, paddingVertical: 6 }}
            >
              <View>
                <BellIcon color={colors.indigo700} />
                {unread > 0 && (
                  <View style={{ position: "absolute", top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.brass, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                    <Text style={{ color: colors.white, fontSize: 10, fontFamily: fonts.uiSemi }}>{unread}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          ) : undefined,
      })}
    >
      <Tabs.Screen name="Fil" options={{ title: family?.name ?? "Fil", tabBarLabel: "Fil", tabBarIcon: FeedIcon }}>
        {() => <FeedScreen onOpenPost={(id) => nav.navigate("Post", { id })} />}
      </Tabs.Screen>
      <Tabs.Screen name="Personnes" options={{ tabBarIcon: PeopleIcon }}>
        {() => <PeopleScreen onOpen={open} canAdd={!!family} onAdd={() => nav.navigate("PersonForm", {})} />}
      </Tabs.Screen>
      <Tabs.Screen name="Arbre" options={{ tabBarIcon: TreeIcon }}>
        {({ route }) => <TreeScreen onOpen={open} focusId={(route.params as { focus?: string } | undefined)?.focus} />}
      </Tabs.Screen>
      <Tabs.Screen name="Cotisations" options={{ tabBarIcon: WalletIcon }}>
        {() => <ContributionsScreen onOpen={(id) => nav.navigate("Event", { id })} canManage={family?.role === "admin" || family?.role === "treasurer"} />}
      </Tabs.Screen>
      <Tabs.Screen
        name="Plus"
        options={{
          tabBarIcon: MoreIcon,
          tabBarBadge: toReview + unread + waiting > 0 ? toReview + unread + waiting : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.brass },
        }}
      >
        {() => {
          const isAdmin = family?.role === "admin";
          const canManageMembers = isAdmin || family?.role === "branch_head";
          return (
            <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 40 }}>
              <Text style={[s.lead, { padding: 20 }]}>
                {family?.name}, {ROLE_LABELS[family?.role ?? "member"]?.toLowerCase()}
              </Text>
              <MenuRow icon={<BellIcon color={colors.indigo700} />} label="Notifications" count={unread} countLabel="nouvelle(s)" onPress={() => { onRefreshCounts(); nav.navigate("Notifications"); }} />
              {waiting > 0 && <MenuRow icon={<DocIcon color={colors.indigo700} />} label="Envois en attente" count={waiting} countLabel="à envoyer" onPress={() => nav.navigate("Pending")} />}
              {family?.person_id && <MenuRow icon={<AccountIcon color={colors.indigo700} />} label="Ma fiche" onPress={() => open(family.person_id!)} />}
              <MenuRow icon={<AccountIcon color={colors.indigo700} />} label="Mon compte" onPress={() => nav.navigate("Account")} />
              <MenuRow icon={<LinkIcon color={colors.indigo700} />} label="Lien de parenté" onPress={() => nav.navigate("Kinship")} />
              <MenuRow icon={<BookIcon color={colors.indigo700} />} label="Mémoire de la famille" onPress={() => nav.navigate("Memory")} />
              <MenuRow icon={<GlobeIcon color={colors.indigo700} />} label="La famille dans le monde" onPress={() => nav.navigate("Diaspora")} />
              <MenuRow icon={<DocIcon color={colors.indigo700} />} label="Propositions" count={toReview} onPress={() => nav.navigate("Proposals")} />
              <MenuRow icon={<CrownIcon color={colors.indigo700} />} label="Titres" onPress={() => nav.navigate("Titles")} />
              {canManageMembers && <MenuRow icon={<PeopleIcon color={colors.indigo700} />} label="Membres et invitations" onPress={() => nav.navigate("Members")} />}
              {isAdmin && <MenuRow icon={<DataIcon color={colors.indigo700} />} label="Données" onPress={() => nav.navigate("Data")} />}
              {isAdmin && <MenuRow icon={<AuditIcon color={colors.indigo700} />} label="Journal" onPress={() => nav.navigate("Audit")} />}
              <MenuRow
                icon={<SwitchIcon color={colors.indigo700} />}
                label="Changer de famille"
                onPress={() => {
                  Alert.alert("Changer de famille", "Revenir au choix de la famille ?", [
                    { text: "Annuler", style: "cancel" },
                    { text: "Changer", onPress: async () => { await session.setFamily(null); nav.navigate("Families"); } },
                  ]);
                }}
              />
              <MenuRow icon={<LogoutIcon color={colors.camwood} />} label="Se déconnecter" danger onPress={confirmLogout} />
            </ScrollView>
          );
        }}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

function MenuRow({
  label,
  count,
  countLabel = "à valider",
  onPress,
  icon,
  danger,
}: {
  label: string;
  count?: number;
  countLabel?: string;
  onPress: () => void;
  icon?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        { alignItems: "center", gap: 12 },
        danger && { backgroundColor: "#FFF8F7" },
        pressed && { backgroundColor: danger ? "#FBEAE8" : colors.indigo50 },
      ]}
    >
      {icon ? <View style={{ width: 24, alignItems: "center" }}>{icon}</View> : null}
      <Text style={[s.name, { fontFamily: fonts.uiMedium, fontSize: 16, flex: 1, color: danger ? colors.camwood : colors.indigo900 }]}>{label}</Text>
      {!!count && (
        <Text style={[s.meta, { color: colors.brass, fontFamily: fonts.uiSemi }]}>
          {count} {countLabel}
        </Text>
      )}
    </Pressable>
  );
}
