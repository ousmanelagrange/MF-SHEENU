import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { api } from "../api";
import { s } from "../components/ui";
import { colors, fonts } from "../theme";
import type { AuditRow } from "../types";

const ACTIONS: Record<string, string> = { create: "Création", update: "Modification", delete: "Suppression", archive: "Archivage", join: "Arrivée" };
const ENTITIES: Record<string, string> = { person: "fiche", parent_child: "filiation", union: "union", family: "famille", membership: "membre", invitation: "invitation", title: "titre", title_holding: "titre attribué" };

export function AuditScreen() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [entity, setEntity] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (e?: string) => {
    setLoading(true);
    try {
      const r = await api<{ items: AuditRow[]; total: number }>("/audit", { query: { entity: e, limit: 50 } });
      setItems(r.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(entity);
  }, [entity, load]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.cotton }}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text style={s.h1}>Journal</Text>
        <Text style={s.lead}>Chaque ajout, modification ou suppression est conservé.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <FilterChip label="Tout" active={!entity} onPress={() => setEntity(undefined)} />
          {Object.entries(ENTITIES).map(([k, label]) => (
            <FilterChip key={k} label={label} active={entity === k} onPress={() => setEntity(k)} />
          ))}
        </View>
      </View>
      {loading && items.length === 0 ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}
      <FlatList
        data={items}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: 140 }}
        renderItem={({ item: r }) => {
          const data = (r.after ?? r.before ?? {}) as Record<string, unknown>;
          const name = [data.first_name, data.last_name].filter(Boolean).join(" ");
          const keys = Object.keys(r.after ?? {}).filter((k) => !["updated_at", "id", "family_id"].includes(k));
          return (
            <View style={[s.row, { alignItems: "flex-start", flexDirection: "column", gap: 2 }]}>
              <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900 }}>
                {(ACTIONS[r.action] ?? r.action)} · {ENTITIES[r.entity] ?? r.entity}
              </Text>
              <Text style={s.sub}>{[r.user_name, new Date(r.created_at).toLocaleString("fr-FR")].filter(Boolean).join(" · ")}</Text>
              {(name || keys.length > 0) && <Text style={s.sub}>{name || keys.slice(0, 4).join(", ")}</Text>}
            </View>
          );
        }}
        ListEmptyComponent={!loading ? <Text style={[s.lead, { padding: 20 }]}>Aucune entrée.</Text> : undefined}
      />
    </View>
  );
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.indigo700 : colors.line, backgroundColor: active ? colors.indigo50 : colors.white }}>
      <Text style={{ fontFamily: fonts.uiMedium, color: colors.indigo900, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}
