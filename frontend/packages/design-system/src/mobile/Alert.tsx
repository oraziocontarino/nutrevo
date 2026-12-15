/**
 * Alert — an inline message about something that happened.
 *
 * The tone is told by icon shape and by the title, never by colour alone, and
 * the palette is `colors.status[tone]` — the quiet tinted trio measured in
 * `tokens/contrast.test.ts`, so the mobile Alert inherits the same guarantee
 * as the web one.
 *
 * Platform note: there is no `role="status"` in React Native. `error` and
 * `warning` keep `accessibilityRole="alert"` and an assertive live region;
 * `info` and `success` are a polite live region instead, which is the closest
 * the platform has to "read it when the user is idle".
 *
 * The dismiss button is a pair, not two loose props: `onDismiss` and
 * `dismissLabel` are given together or neither is. A button without an
 * accessible name must not exist, so forgetting the label is a compile error
 * here, not a button that quietly fails to appear.
 */
import { type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  borderWidths,
  iconSizes,
  radii,
  spacing,
  typography,
  type StatusTone,
} from "../tokens";
import { CrossIcon, TickIcon } from "./icons";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";

export type AlertTone = "info" | "success" | "warning" | "error";

type AlertBaseProps = {
  readonly tone: AlertTone;
  readonly title: string;
  readonly description?: string;
  /** Replaces the built-in icon of the tone. */
  readonly icon?: ReactNode;
};

/** Dismissable or not: the handler and its accessible name travel together. */
export type AlertDismissProps =
  | { readonly onDismiss?: never; readonly dismissLabel?: never }
  | {
      readonly onDismiss: () => void;
      /** The accessible name of the dismiss button, e.g. "Chiudi l'avviso". */
      readonly dismissLabel: string;
    };

export type AlertProps = AlertBaseProps & AlertDismissProps;

/** `error` is the word the reader knows; `danger` is the token path. */
const STATUS: Readonly<Record<AlertTone, StatusTone>> = {
  info: "info",
  success: "success",
  warning: "warning",
  error: "danger",
};

const GLYPH = iconSizes.lg;

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  body: { flex: 1, gap: spacing.xxs },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  description: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  glyphBox: {
    width: GLYPH,
    height: GLYPH,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    width: GLYPH,
    height: GLYPH,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thick,
    alignItems: "center",
    justifyContent: "center",
  },
  infoBar: {
    width: borderWidths.thick,
    height: GLYPH * 0.45,
    borderRadius: borderWidths.thick,
  },
  triangle: {
    width: 0,
    height: 0,
    borderLeftWidth: GLYPH / 2,
    borderRightWidth: GLYPH / 2,
    borderBottomWidth: GLYPH,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  dismiss: {
    width: iconSizes.xl,
    height: iconSizes.xl,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
  },
});

function ToneGlyph({
  tone,
  color,
}: {
  readonly tone: AlertTone;
  readonly color: string;
}) {
  if (tone === "warning") {
    return (
      <View accessible={false} style={styles.glyphBox}>
        <View style={[styles.triangle, { borderBottomColor: color }]} />
      </View>
    );
  }
  if (tone === "error") {
    return <CrossIcon size={GLYPH} color={color} />;
  }
  return (
    <View accessible={false} style={[styles.circle, { borderColor: color }]}>
      {tone === "success" ? (
        <TickIcon size={GLYPH * 0.7} color={color} />
      ) : (
        <View style={[styles.infoBar, { backgroundColor: color }]} />
      )}
    </View>
  );
}

export function Alert({
  tone,
  title,
  description,
  icon,
  onDismiss,
  dismissLabel,
}: AlertProps) {
  const theme = useTheme();
  const palette = theme.colors.status[STATUS[tone]];
  const isUrgent = tone === "error" || tone === "warning";

  return (
    <View
      accessibilityLiveRegion={isUrgent ? "assertive" : "polite"}
      style={[
        styles.root,
        {
          backgroundColor: palette.surface,
          borderWidth: theme.borderWidths.hairline,
          borderColor: palette.border,
        },
      ]}
      {...(isUrgent ? { accessibilityRole: "alert" as const } : {})}
    >
      {icon === undefined ? (
        <ToneGlyph tone={tone} color={palette.border} />
      ) : (
        <View accessible={false} style={styles.glyphBox}>
          {icon}
        </View>
      )}
      <View style={styles.body}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        {description === undefined ? null : (
          <Text style={[styles.description, { color: palette.text }]}>
            {description}
          </Text>
        )}
      </View>
      {onDismiss === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          hitSlop={hitSlopFor(iconSizes.xl)}
          onPress={onDismiss}
          style={styles.dismiss}
        >
          <CrossIcon size={iconSizes.md} color={palette.text} />
        </Pressable>
      )}
    </View>
  );
}
