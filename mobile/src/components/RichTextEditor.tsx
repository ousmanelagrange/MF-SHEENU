import { useRef, type RefObject } from "react";
import { Pressable, ScrollView, Text, TextInput, View, type TextInputInstance } from "react-native";
import { colors, fonts } from "../theme";

const EMOJIS = ["😀", "❤️", "🎉", "🙏", "👍", "🕊️", "👩‍👧‍👦", "🇨🇲"];

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Écrivez…",
  minHeight = 120,
  autoFocus = false,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  autoFocus?: boolean;
  inputRef?: RefObject<TextInputInstance | null>;
}) {
  const ref = useRef<TextInputInstance | null>(null);
  const selection = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const attach = (instance: TextInputInstance | null) => {
    ref.current = instance;
    if (inputRef) inputRef.current = instance;
  };

  const replaceRange = (text: string, cursorStart: number, cursorEnd: number) => {
    const { start, end } = selection.current;
    const next = `${value.slice(0, start)}${text}${value.slice(end)}`;
    selection.current = { start: cursorStart, end: cursorEnd };
    onChange(next);
    requestAnimationFrame(() => ref.current?.setSelection(cursorStart, cursorEnd));
  };

  const wrap = (before: string, after: string) => {
    const { start, end } = selection.current;
    const selected = value.slice(start, end) || "texte";
    replaceRange(`${before}${selected}${after}`, start + before.length, start + before.length + selected.length);
  };

  const insert = (emoji: string) => {
    const start = selection.current.start;
    replaceRange(emoji, start + emoji.length, start + emoji.length);
  };

  return (
    <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.white, overflow: "hidden" }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 6, paddingVertical: 5, alignItems: "center", gap: 5 }}>
        <Pressable onPress={() => wrap("**", "**")} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 5, backgroundColor: colors.indigo50 }}>
          <Text style={{ fontFamily: fonts.uiSemi, color: colors.indigo700 }}>B</Text>
        </Pressable>
        <Pressable onPress={() => wrap("_", "_")} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 5, backgroundColor: colors.indigo50 }}>
          <Text style={{ fontFamily: fonts.ui, fontStyle: "italic", color: colors.indigo700 }}>I</Text>
        </Pressable>
        <View style={{ width: 1, height: 18, backgroundColor: colors.line, marginHorizontal: 2 }} />
        {EMOJIS.map((emoji) => (
          <Pressable key={emoji} onPress={() => insert(emoji)} hitSlop={6} style={{ paddingHorizontal: 4, paddingVertical: 2 }}>
            <Text style={{ fontSize: 17 }}>{emoji}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <TextInput
        ref={attach}
        value={value}
        onChangeText={onChange}
        onSelectionChange={(e) => { selection.current = e.nativeEvent.selection; }}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline
        autoFocus={autoFocus}
        style={{ fontFamily: fonts.ui, fontSize: 16, lineHeight: 23, color: colors.indigo900, minHeight, textAlignVertical: "top", paddingHorizontal: 12, paddingVertical: 10 }}
      />
    </View>
  );
}
