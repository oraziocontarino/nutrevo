/**
 * TabBar — the bar of primary destinations along the bottom of the screen.
 * On a phone this *is* the navigation: it is why there is no `Drawer` here.
 *
 * It does not know how the application routes. A destination is rendered
 * through `renderItem`, so the application can wrap it in its own navigator
 * link; without one, each destination is a `Pressable` calling `onSelect`.
 *
 * The current destination carries `accessibilityState={{ selected: true }}`,
 * an indicator bar and a heavier label — never colour alone.
 *
 * Platform notes:
 *   - `renderItem` is given a `style` where the web twin gives a `className`:
 *     React Native has no classes. Everything else matches prop for prop;
 *   - the home indicator arrives as the `safeAreaInset` number, because React
 *     Native has no `env(safe-area-inset-bottom)`;
 *   - `href` is accepted and ignored by the fallback rendering, so the item
 *     shape stays identical to the web's; a navigator link reads it through
 *     `renderItem`.
 */
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { radii, spacing, touchTargets, typography } from "../tokens";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "./themeContext";

export type TabBarItem = {
  /** Stable key; matched against `selectedKey`. */
  readonly key: string;
  /** The visible label, already translated. */
  readonly label: string;
  readonly icon: IconName;
  /** Where it goes, read by the application's own link in `renderItem`. */
  readonly href?: string;
};

/** What `renderItem` is given. Everything but the element is decided here. */
export type TabBarItemRenderProps = {
  readonly item: TabBarItem;
  readonly isSelected: boolean;
  /** Put this on your own element: it carries the whole look of a destination. */
  readonly style: StyleProp<ViewStyle>;
  /** The icon over the label, already laid out. Render it as the child. */
  readonly children: ReactNode;
};

export type TabBarProps = {
  /** The accessible name of the navigation, already translated. */
  readonly label: string;
  readonly items: readonly TabBarItem[];
  readonly selectedKey?: string;
  /** Called by the fallback rendering of a destination. */
  readonly onSelect?: (key: string) => void;
  /** Render a destination yourself — with your navigator's link, say. */
  readonly renderItem?: (props: TabBarItemRenderProps) => ReactNode;
  /** Platform-only: `useSafeAreaInsets().bottom`, passed by the application. */
  readonly safeAreaInset?: number;
};

const styles = StyleSheet.create({
  bar: { flexDirection: "row" },
  item: { flex: 1, minWidth: 0 },
  link: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xxs,
    // `touchTargets.minimum` is the floor; a two-line target wants more.
    minHeight: Math.max(touchTargets.minimum, 56),
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  indicator: {
    // The indicator's own geometry: a short bar over the icon.
    width: 24,
    height: 3,
    borderRadius: radii.pill,
  },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
    lineHeight: typography.size.xs * typography.lineHeight.tight,
  },
});

export function TabBar({
  label,
  items,
  selectedKey,
  onSelect,
  renderItem,
  safeAreaInset = 0,
}: TabBarProps) {
  const theme = useTheme();

  const defaultItem = ({
    item,
    isSelected,
    style,
    children,
  }: TabBarItemRenderProps): ReactNode => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: isSelected }}
      style={style}
      {...(onSelect === undefined ? {} : { onPress: () => onSelect(item.key) })}
    >
      {children}
    </Pressable>
  );

  const render = renderItem ?? defaultItem;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[
        styles.bar,
        {
          paddingBottom: safeAreaInset,
          backgroundColor: theme.colors.surfaceRaised,
          borderTopWidth: theme.borderWidths.hairline,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      {items.map((item) => {
        const isSelected = item.key === selectedKey;
        const tint = isSelected ? theme.colors.accent : theme.colors.textMuted;
        return (
          <View key={item.key} style={styles.item}>
            {render({
              item,
              isSelected,
              style: styles.link,
              children: (
                <>
                  <View
                    accessible={false}
                    style={[
                      styles.indicator,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.accent
                          : "transparent",
                      },
                    ]}
                  />
                  <Icon name={item.icon} size="md" color={tint} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.label,
                      {
                        color: tint,
                        fontWeight: isSelected ? "600" : "500",
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </>
              ),
            })}
          </View>
        );
      })}
    </View>
  );
}
