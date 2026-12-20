// Choix de la famille à ouvrir (un compte peut appartenir à plusieurs familles).

import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api, session } from "../api";
import { s } from "../components/ui";
import { colors, fonts } from "../theme";
import { ROLE_LABELS, type MyFamily } from "../types";

export function FamiliesScreen({ onPick, onLogout }: { onPick: (f: MyFamily) => void; onLogout: () => void }) {
  const [items, setItems] = useState<MyFamily[] | null>(null);
  useEffect(() => {
    api<MyFamily[]>("/families")
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  return (
    <ScrollView style={{ backgroundColor: colors.cotton }} contentContainerStyle={{ paddingBottom: 140 }}>
      <Text style={[s.lead, { padding: 20 }]}>
        Comme des groupes WhatsApp : dans chaque famille vous avez votre rôle et votre fiche, et aucune ne voit les autres.
      </Text>
      {!items && <ActivityIndicator style={{ marginTop: 24 }} />}
      {items?.map((f) => (
        <Pressable
          key={f.id}
          onPress={async () => {
            await session.setFamily(f.id);
            onPick(f);
          }}
          style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.indigo50 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[s.name, { fontSize: 18 }]}>{f.name}</Text>
            <Text style={s.sub}>{[f.community, ROLE_LABELS[f.role]].filter(Boolean).join(", ")}</Text>
          </View>
          <Text style={s.meta}>Ouvrir</Text>
        </Pressable>
      ))}
      {items?.length === 0 && (
        <Text style={[s.lead, { padding: 20 }]}>
          Vous n'appartenez encore à aucune famille. Ouvrez le lien d'invitation reçu sur WhatsApp.
        </Text>
      )}
      <Pressable
        onPress={() => {
          Alert.alert("Se déconnecter", "Voulez-vous vous déconnecter de cet appareil ?", [
            { text: "Annuler", style: "cancel" },
            { text: "Se déconnecter", style: "destructive", onPress: onLogout },
          ]);
        }}
        style={{ margin: 20, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: "#E7CACA", backgroundColor: "#FFF8F7", alignSelf: "flex-start" }}
      >
        <Text style={{ fontFamily: fonts.uiSemi, color: colors.camwood }}>Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}
