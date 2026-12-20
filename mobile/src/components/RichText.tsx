import { Text, type TextStyle } from "react-native";
import { fonts } from "../theme";

const SPLIT = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)/g;

export function RichText({ text, style }: { text: string; style?: TextStyle | TextStyle[] }) {
  const parts = text.split(SPLIT).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <Text key={i} style={{ fontFamily: fonts.uiSemi }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith("__") && part.endsWith("__")) {
          return (
            <Text key={i} style={{ fontFamily: fonts.uiSemi }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
          return (
            <Text key={i} style={{ fontStyle: "italic" }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}
