/**
 * Select — a closed list of options.
 *
 * Platform note: there is no popover anchored to a trigger on a phone, and a
 * drop-down list under the keyboard is unreachable. The options open in the
 * same bottom sheet `Dialog` uses. Same props as the web twin, including the
 * `string | null` key: the list is a presentation detail, the contract is not.
 */
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { iconSizes, radii, spacing, touchTargets, typography } from "../tokens";
import { fieldStyles } from "./fieldStyles";
import { FormField } from "./FormField";
import { ChevronIcon, TickIcon } from "./icons";
import { useTheme } from "./themeContext";

export type SelectItem = {
  readonly id: string;
  readonly label: string;
  readonly isDisabled?: boolean;
};

export type SelectProps = {
  readonly label: string;
  readonly items: readonly SelectItem[];
  readonly selectedKey?: string | null;
  readonly onSelectionChange?: (key: string | null) => void;
  readonly placeholder?: string;
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  value: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
  },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "70%",
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingVertical: spacing.sm,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  optionLabel: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
  },
});

export function Select({
  label,
  items,
  selectedKey,
  onSelectionChange,
  placeholder,
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  isInvalid = false,
}: SelectProps) {
  const theme = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const selected = items.find((item) => item.id === selectedKey);
  const valueText = selected?.label ?? placeholder;

  const choose = (id: string): void => {
    setIsOpen(false);
    onSelectionChange?.(id);
  };

  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
      {...(isInvalid && errorMessage !== undefined ? { errorMessage } : {})}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled, expanded: isOpen }}
        {...(description === undefined
          ? {}
          : { accessibilityHint: description })}
        aria-invalid={isInvalid}
        aria-required={isRequired}
        disabled={isDisabled}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          fieldStyles.control,
          styles.trigger,
          {
            backgroundColor: pressed
              ? theme.colors.surfaceSunken
              : theme.colors.surfaceRaised,
            borderWidth: theme.borderWidths.hairline,
            borderColor: isInvalid
              ? theme.colors.danger
              : theme.colors.borderStrong,
            opacity: isDisabled ? 0.5 : 1,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.value,
            {
              color:
                selected === undefined
                  ? theme.colors.textMuted
                  : theme.colors.text,
            },
          ]}
        >
          {valueText}
        </Text>
        <ChevronIcon size={iconSizes.md} color={theme.colors.textMuted} />
      </Pressable>

      <Modal
        visible={isOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
          onPress={() => setIsOpen(false)}
        >
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { backgroundColor: theme.colors.surfaceRaised },
            ]}
          >
            <ScrollView accessibilityRole="menu">
              {items.map((item) => {
                const isSelected = item.id === selectedKey;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="menuitem"
                    accessibilityLabel={item.label}
                    accessibilityState={{
                      selected: isSelected,
                      disabled: item.isDisabled === true,
                    }}
                    disabled={item.isDisabled === true}
                    onPress={() => choose(item.id)}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: pressed
                          ? theme.colors.surfaceSunken
                          : "transparent",
                        opacity: item.isDisabled === true ? 0.5 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        { color: theme.colors.text },
                        isSelected ? { fontWeight: "600" } : null,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {isSelected ? (
                      <TickIcon
                        size={iconSizes.md}
                        color={theme.colors.accent}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </FormField>
  );
}
