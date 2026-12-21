// Briques d'interface mobiles : marque ntienya, portrait, badge de titre, ligne de personne, champ, bouton.

import { useState, type ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { colors, fonts } from "../theme";
import type { PersonSummary } from "../types";

export function Mark({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  const ground = inverted ? "#F4F5F8" : colors.indigo700;
  const ink = inverted ? colors.indigo700 : "#F4F5F8";
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect width={48} height={48} rx={9} fill={ground} />
      {["M24 7l7 7-7 7-7-7z", "M15 18l7 7-7 7-7-7z", "M33 18l7 7-7 7-7-7z", "M24 27l7 7-7 7-7-7z"].map((d) => (
        <Path key={d} d={d} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      ))}
      {["M24 12l2 2-2 2-2-2z", "M15 23l2 2-2 2-2-2z", "M33 23l2 2-2 2-2-2z", "M24 32l2 2-2 2-2-2z"].map((d) => (
        <Path key={d} d={d} fill={ink} />
      ))}
    </Svg>
  );
}

export function lifeSpan(p: Pick<PersonSummary, "birth_year" | "death_year" | "is_living">) {
  if (!p.birth_year && !p.death_year) return p.is_living ? "" : "Défunt(e)";
  if (p.is_living) return p.birth_year ? `né(e) en ${p.birth_year}` : "";
  return `${p.birth_year ?? "?"} – ${p.death_year ?? "?"}`;
}

export function Avatar({ person, size = 40 }: { person: PersonSummary; size?: number }) {
  const female = person.sex === "F";
  const style = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: female ? "#EFE7EE" : colors.indigo100,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    overflow: "hidden" as const,
    opacity: person.is_living ? 1 : 0.85,
  };
  return (
    <View style={style}>
      {person.photo_url ? (
        <Image source={{ uri: person.photo_url }} style={{ width: size, height: size }} />
      ) : (
        <Text style={{ fontFamily: fonts.name, fontSize: size * 0.38, color: female ? "#6A3B5E" : colors.indigo700 }}>
          {`${person.first_name?.[0] ?? ""}${person.last_name?.[0] ?? ""}`.toUpperCase()}
        </Text>
      )}
    </View>
  );
}

export function MeAvatar({
  person,
  size = 40,
  showPlus = false,
}: {
  person: PersonSummary | null;
  size?: number;
  showPlus?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: colors.indigo700,
        padding: 2,
      }}
    >
      {person ? (
        <Avatar person={person} size={size - 4} />
      ) : (
        <View
          style={{
            flex: 1,
            borderRadius: (size - 4) / 2,
            backgroundColor: colors.indigo100,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: fonts.ui, fontSize: size * 0.42, color: colors.indigo700 }}>+</Text>
        </View>
      )}
      {showPlus && (
        <View
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: size * 0.16,
            backgroundColor: colors.indigo700,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: fonts.uiSemi, fontSize: size * 0.22, color: colors.white }}>+</Text>
        </View>
      )}
    </View>
  );
}

export function TitleChip({ person }: { person: PersonSummary }) {
  const t = person.titles.find((x) => x.active);
  if (!t) return null;
  return (
    <View style={[s.chip, { backgroundColor: `${t.badge_color}1A` }]}>
      <View style={[s.diamond, { backgroundColor: t.badge_color }]} />
      <Text style={[s.chipText, { color: t.badge_color }]}>{t.name}</Text>
    </View>
  );
}

export function PersonRow({
  person,
  meta,
  metaColor,
  onPress,
}: {
  person: PersonSummary;
  meta?: string;
  metaColor?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.indigo50 }]}>
      <Avatar person={person} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text style={s.name} numberOfLines={1}>
            {person.display_name}
          </Text>
          <TitleChip person={person} />
        </View>
        {!!lifeSpan(person) && <Text style={s.sub}>{lifeSpan(person)}</Text>}
      </View>
      {meta ? <Text style={[s.meta, metaColor ? { color: metaColor, fontFamily: fonts.uiMedium } : null]}>{meta}</Text> : null}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const [visible, setVisible] = useState(false);
  const secure = !!props.secureTextEntry;
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.label}>{props.label}</Text>
      <View>
        <TextInput
          placeholderTextColor={colors.muted}
          {...props}
          secureTextEntry={secure && !visible}
          style={[s.input, secure && { paddingRight: 74 }, props.style]}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            onPress={() => setVisible((v) => !v)}
            style={{ position: "absolute", right: 10, top: 10, padding: 6 }}
          >
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: colors.indigo700 }}>{visible ? "Masquer" : "Voir"}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  kind = "primary",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: "primary" | "ghost";
}) {
  const primary = kind === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        primary ? { backgroundColor: colors.indigo700 } : { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
        (pressed || disabled) && { opacity: 0.75 },
      ]}
    >
      <Text style={[s.btnText, { color: primary ? colors.white : colors.indigo900 }]}>{title}</Text>
    </Pressable>
  );
}

export function FormScreen({
  children,
  style,
  contentContainerStyle,
  keyboardVerticalOffset = 96,
  ...props
}: ScrollViewProps & { children: ReactNode; keyboardVerticalOffset?: number }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.cotton }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}
    >
      <ScrollView
        style={[{ backgroundColor: colors.cotton }, style]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[{ padding: 20, paddingBottom: 140, flexGrow: 1 }, contentContainerStyle]}
        {...props}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    backgroundColor: colors.white,
  },
  name: { fontFamily: fonts.name, fontSize: 16, color: colors.indigo900, flexShrink: 1 },
  sub: { fontFamily: fonts.ui, fontSize: 13.5, color: colors.muted, marginTop: 2 },
  meta: { fontFamily: fonts.ui, fontSize: 13, color: colors.muted },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  diamond: { width: 6, height: 6, transform: [{ rotate: "45deg" }] },
  chipText: { fontFamily: fonts.uiMedium, fontSize: 12 },
  label: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.indigo900, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: fonts.ui,
    fontSize: 16,
    color: colors.indigo900,
    backgroundColor: colors.white,
  },
  btn: { borderRadius: 6, paddingVertical: 13, alignItems: "center" },
  btnText: { fontFamily: fonts.uiSemi, fontSize: 16 },
  h1: { fontFamily: fonts.name, fontSize: 28, color: colors.indigo900 },
  lead: { fontFamily: fonts.ui, fontSize: 15, color: colors.muted, lineHeight: 22 },
  section: { fontFamily: fonts.uiSemi, fontSize: 14, color: colors.muted, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 8 },
  error: { fontFamily: fonts.ui, color: colors.camwood, marginBottom: 12 },
  screen: { flex: 1, backgroundColor: colors.cotton },
  eyebrow: { fontFamily: fonts.uiSemi, fontSize: 13, color: colors.muted, textTransform: "uppercase", letterSpacing: 0.4 },
  field: { borderWidth: 1, borderColor: colors.line, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.ui, fontSize: 15, color: colors.indigo900, backgroundColor: colors.white },
  secondaryBtn: { borderWidth: 1, borderColor: colors.line, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.white },
  secondaryBtnText: { fontFamily: fonts.uiSemi, fontSize: 14, color: colors.indigo700 },
  primaryBtn: { borderRadius: 6, paddingVertical: 13, alignItems: "center", backgroundColor: colors.indigo700 },
  primaryBtnText: { fontFamily: fonts.uiSemi, fontSize: 16, color: colors.white },
});


export function Loader() {
  return (
    <View style={{ padding: 40, alignItems: "center" }}>
      <Text style={{ fontFamily: fonts.ui, color: colors.muted }}>Chargement…</Text>
    </View>
  );
}

export function Empty({ icon, text }: { icon?: string; text: string }) {
  return (
    <View style={{ padding: 32, alignItems: "center", gap: 8 }}>
      {!!icon && <Text style={{ fontSize: 28 }}>{icon}</Text>}
      <Text style={{ fontFamily: fonts.ui, color: colors.muted, textAlign: "center", lineHeight: 21 }}>{text}</Text>
    </View>
  );
}

/** Choix entre quelques vues (ex. « À valider » / « Mes propositions »). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: "row", margin: 16, backgroundColor: colors.indigo50, borderRadius: 8, padding: 3 }}>
      {options.map(([v, label]) => (
        <Pressable
          key={v}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === v }}
          onPress={() => onChange(v)}
          style={{
            flex: 1,
            alignItems: "center",
            paddingVertical: 8,
            borderRadius: 6,
            backgroundColor: value === v ? colors.white : "transparent",
          }}
        >
          <Text style={{ fontFamily: value === v ? fonts.uiSemi : fonts.ui, color: colors.indigo900 }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
