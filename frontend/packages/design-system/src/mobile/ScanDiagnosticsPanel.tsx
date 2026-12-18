/**
 * ScanDiagnosticsPanel — i numeri dell'ultima lettura, da fotografare.
 *
 * Il gemello di `web/ScanDiagnosticsPanel.tsx`: stesse proprietà, stesso nome,
 * perché il pannello esiste per la stessa ragione sulle due superfici — la
 * lettura del fronte muore sul dispositivo di qualcun altro, e finché non si
 * vedono i numeri la diagnosi è un'ipotesi.
 *
 * **Non sa niente**: riceve righe già scritte e testi grezzi, e li disegna. I
 * testi grezzi sono dati non fidati — la fotografia di una scatola — e nessuno
 * di questi valori lascia il dispositivo.
 */
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { Button } from "./Button";
import { useTheme } from "./themeContext";

/** Una riga: che cosa è stato misurato, e quanto. */
export type ScanDiagnosticsRow = {
  readonly label: string;
  readonly value: string;
};

export type ScanDiagnosticsPanelProps = {
  readonly title: string;
  readonly rows: readonly ScanDiagnosticsRow[];
  readonly textsTitle: string;
  readonly texts: readonly string[];
  readonly emptyLabel: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
};

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  label: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  value: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    textAlign: "right",
  },
  text: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  rows: { gap: spacing.xxs },
});

export function ScanDiagnosticsPanel({
  title,
  rows,
  textsTitle,
  texts,
  emptyLabel,
  closeLabel,
  onClose,
}: ScanDiagnosticsPanelProps) {
  const theme = useTheme();

  return (
    <View style={styles.root}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.colors.text }]}
      >
        {title}
      </Text>
      <View style={styles.rows}>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <Text style={[styles.label, { color: theme.colors.textMuted }]}>
              {row.label}
            </Text>
            <Text style={[styles.value, { color: theme.colors.text }]}>
              {row.value}
            </Text>
          </View>
        ))}
      </View>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.colors.text }]}
      >
        {textsTitle}
      </Text>
      {texts.length === 0 ? (
        <Text style={[styles.text, { color: theme.colors.textMuted }]}>
          {emptyLabel}
        </Text>
      ) : (
        <View style={styles.rows}>
          {texts.map((text, index) => (
            // L'indice entra nella chiave: due letture della stessa scatola
            // danno la stessa stringa, e restano due letture diverse.
            <Text
              key={`${String(index)}:${text}`}
              style={[styles.text, { color: theme.colors.text }]}
            >
              {text}
            </Text>
          ))}
        </View>
      )}
      <Button variant="secondary" onPress={onClose}>
        {closeLabel}
      </Button>
    </View>
  );
}
