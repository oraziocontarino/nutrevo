/**
 * The four glyphs the components draw: cross, tick, dash, chevron.
 *
 * Platform note: the web twins are inline `<svg>` paths. Here they are plain
 * `View`s with a border and a rotation — no font, no glyph character, no text
 * node. A drawing is never read out: every one of these is marked
 * `accessible={false}`, and the control around it carries the name.
 *
 * Sizes come from `iconSizes`, strokes from `borderWidths`; the colour is the
 * caller's, because it is the only part that changes with the theme.
 *
 * Internal: not exported from `index.ts`.
 */
import { StyleSheet, View } from "react-native";
import { borderWidths } from "../tokens";

type GlyphProps = {
  readonly size: number;
  readonly color: string;
};

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
  bar: { position: "absolute", borderRadius: borderWidths.thick },
});

/** A diagonal cross: "clear", "remove", "close". */
export function CrossIcon({ size, color }: GlyphProps) {
  const bar = {
    width: size,
    height: borderWidths.thick,
    backgroundColor: color,
  };
  return (
    <View
      accessible={false}
      style={[styles.box, { width: size, height: size }]}
    >
      <View style={[styles.bar, bar, { transform: [{ rotate: "45deg" }] }]} />
      <View style={[styles.bar, bar, { transform: [{ rotate: "-45deg" }] }]} />
    </View>
  );
}

/** A tick: the selected state of a `Checkbox` or a `ListBoxItem`. */
export function TickIcon({ size, color }: GlyphProps) {
  return (
    <View
      accessible={false}
      style={[styles.box, { width: size, height: size }]}
    >
      <View
        style={{
          width: size * 0.4,
          height: size * 0.75,
          borderRightWidth: borderWidths.thick,
          borderBottomWidth: borderWidths.thick,
          borderColor: color,
          transform: [{ rotate: "45deg" }, { translateY: -size * 0.08 }],
        }}
      />
    </View>
  );
}

/** A horizontal bar: the indeterminate state of a `Checkbox`. */
export function DashIcon({ size, color }: GlyphProps) {
  return (
    <View
      accessible={false}
      style={[styles.box, { width: size, height: size }]}
    >
      <View
        style={{
          width: size * 0.7,
          height: borderWidths.thick,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** A chevron pointing down: the trigger of a `Select`, an expandable row. */
export function ChevronIcon({
  size,
  color,
  isUp = false,
}: GlyphProps & { readonly isUp?: boolean }) {
  return (
    <View
      accessible={false}
      style={[styles.box, { width: size, height: size }]}
    >
      <View
        style={{
          width: size * 0.5,
          height: size * 0.5,
          borderRightWidth: borderWidths.thick,
          borderBottomWidth: borderWidths.thick,
          borderColor: color,
          transform: [
            { translateY: isUp ? size * 0.12 : -size * 0.12 },
            { rotate: isUp ? "225deg" : "45deg" },
          ],
        }}
      />
    </View>
  );
}
