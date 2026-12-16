/**
 * BarcodeScanner — the one component whose platform difference reaches the
 * implementation. Same name and same props as the web twin
 * (`onDetected(barcode)`, `isActive`, `videoLabel`, `hintLabel`), different
 * machinery: `expo-camera` here, `BarcodeDetector` there.
 *
 * **Inside the viewfinder there is no command**, exactly as on the web: the
 * picture, a veil with a free window in the middle, four white corners drawing the
 * shape of the code and one short line underneath. The web's picture fallback has
 * no twin here and never had one — a phone that cannot open its camera has no file
 * picker worth offering — which is why `BarcodePicturePicker` exists on the web
 * alone.
 *
 * The permission is asked for **only** when `isActive` turns true — never on
 * mount, never on a screen the user has not opened. The screen turns it on as soon
 * as the reader arrives, because pressing «Scansiona» was already the consent. A
 * refusal is reported through `onError` and draws nothing: it must not crash and
 * must not loop.
 *
 * The camera is released whenever `isActive` turns false and on unmount,
 * because `CameraView` is simply not rendered then. A camera left on is a
 * defect that is only noticed on the user's own phone, which is to say late.
 */
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from "expo-camera";
import { borderWidths, radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type BarcodeScannerProps = {
  /** Called once, with the first barcode read. The scanner then stops. */
  readonly onDetected: (barcode: string) => void;
  /** Camera refused, or unreadable. */
  readonly onError: (error: Error) => void;
  /** The camera is asked for only while this is true. */
  readonly isActive: boolean;
  /** Accessible name of the live preview, e.g. "Inquadratura della fotocamera". */
  readonly videoLabel: string;
  /** The one line under the window, e.g. "Inquadra il codice a barre sulla confezione". */
  readonly hintLabel: string;
};

/** The five symbologies a pet-food label carries. Same five as the web twin. */
const FORMATS: readonly BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
];

const CORNER = spacing.xxl;

const styles = StyleSheet.create({
  // The viewfinder fills the content area, as the web's frame does.
  root: {
    width: "100%",
    flexGrow: 1,
    minHeight: 320,
    borderRadius: radii.lg,
    overflow: "hidden",
  },
  camera: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  // The veil, in four strips around a window that stays genuinely free.
  veilFill: { flex: 1 },
  viewfinder: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  window: { width: "78%", maxWidth: 352, aspectRatio: 3 / 2 },
  windowRow: { flexDirection: "row", justifyContent: "center" },
  corner: {
    position: "absolute",
    width: CORNER,
    height: CORNER,
  },
  topStart: {
    top: 0,
    left: 0,
    borderTopWidth: borderWidths.thick,
    borderLeftWidth: borderWidths.thick,
    borderTopLeftRadius: radii.md,
  },
  topEnd: {
    top: 0,
    right: 0,
    borderTopWidth: borderWidths.thick,
    borderRightWidth: borderWidths.thick,
    borderTopRightRadius: radii.md,
  },
  bottomStart: {
    bottom: 0,
    left: 0,
    borderBottomWidth: borderWidths.thick,
    borderLeftWidth: borderWidths.thick,
    borderBottomLeftRadius: radii.md,
  },
  bottomEnd: {
    bottom: 0,
    right: 0,
    borderBottomWidth: borderWidths.thick,
    borderRightWidth: borderWidths.thick,
    borderBottomRightRadius: radii.md,
  },
  hint: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
});

export function BarcodeScanner({
  onDetected,
  onError,
  isActive,
  videoLabel,
  hintLabel,
}: BarcodeScannerProps) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const doneRef = useRef(false);

  useEffect(() => {
    if (!isActive) {
      doneRef.current = false;
      return;
    }
    if (permission === null || permission.granted) return;

    if (!permission.canAskAgain) {
      onError(new Error("Camera permission was permanently refused"));
      return;
    }

    let cancelled = false;
    void requestPermission()
      .then((result) => {
        if (cancelled || result.granted) return;
        onError(new Error("Camera permission was refused"));
      })
      .catch((reason: unknown) => {
        onError(reason instanceof Error ? reason : new Error(String(reason)));
      });

    return () => {
      cancelled = true;
    };
  }, [isActive, permission, requestPermission, onError]);

  const read = (result: BarcodeScanningResult): void => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDetected(result.data);
  };

  const veil = { backgroundColor: theme.colors.cameraVeil };
  const stroke = { borderColor: theme.colors.onCamera };

  const isLive = isActive && permission?.granted === true;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={videoLabel}
      style={[styles.root, { backgroundColor: theme.colors.surfaceInverted }]}
    >
      {isLive ? (
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: [...FORMATS] }}
          onBarcodeScanned={read}
        />
      ) : null}

      {/* The viewfinder is decoration over the picture, and never a control. */}
      <View style={styles.viewfinder} pointerEvents="none">
        <View style={[styles.veilFill, veil]} />
        <View style={styles.windowRow}>
          <View style={[styles.veilFill, veil]} />
          <View style={styles.window}>
            <View style={[styles.corner, styles.topStart, stroke]} />
            <View style={[styles.corner, styles.topEnd, stroke]} />
            <View style={[styles.corner, styles.bottomStart, stroke]} />
            <View style={[styles.corner, styles.bottomEnd, stroke]} />
          </View>
          <View style={[styles.veilFill, veil]} />
        </View>
        <View style={[styles.veilFill, veil]} />
        <Text style={[styles.hint, { color: theme.colors.onCamera }]}>
          {hintLabel}
        </Text>
      </View>
    </View>
  );
}
