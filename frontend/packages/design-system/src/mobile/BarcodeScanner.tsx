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
import type {
  BarcodeScannerProps,
  CapturedPicture,
  ScannedFrame,
} from "../scannerContract";
import { useTheme } from "./themeContext";

export type { BarcodeScannerProps, CapturedPicture, ScannedFrame };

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
  status: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    top: spacing.lg,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "500",
    textAlign: "center",
  },
  // Il conto alla rovescia, grande e al centro della finestra.
  countdown: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  countdownNumber: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xxl,
    fontWeight: "700",
    textAlign: "center",
  },
  countdownHint: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
  /* La frase del secondo di avvio, dove poi comparirà il conto: chi guarda non
     deve spostare gli occhi quando l'una lascia il posto all'altro. */
  centre: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "500",
    textAlign: "center",
    textAlignVertical: "center",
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
  statusLabel,
  centreLabel,
  countdownLabel,
  countdownHint,
  onFrame,
}: BarcodeScannerProps) {
  /*
   * `onFrame` is accepted and, for now, never called.
   *
   * The prop is part of the shared signature and has to be here: the screens of
   * the two platforms are the same code, and a prop that existed on one side
   * only would be the exact drift `scannerContract.ts` was written to stop.
   *
   * What is missing is underneath it. Capturing a frame here means
   * `takePictureAsync` on the camera, and the only consumer of those frames is
   * the text recogniser of `ocr.native.ts`, which answers `null` for everything
   * until the development build exists. Capturing four pictures a second to feed
   * a reader that cannot read is a flat battery and nothing else, so this stays
   * quiet until there is something at the other end — and the day there is, the
   * change is inside this file and no caller moves.
   */
  void onFrame;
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
        {centreLabel === undefined ? null : (
          /* Letta ad alta voce, al contrario del numero: è una frase, e dice
             a chi non vede l'immagine che l'attesa è voluta e breve. */
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.centre, { color: theme.colors.onCamera }]}
          >
            {centreLabel}
          </Text>
        )}
        {countdownLabel === undefined ? null : (
          /* Il conto alla rovescia, al centro della finestra. Informazione e
             non comando: dentro l'inquadratura non c'è niente da premere. */
          <View style={styles.countdown}>
            <Text
              style={[styles.countdownNumber, { color: theme.colors.onCamera }]}
            >
              {countdownLabel}
            </Text>
            {countdownHint === undefined ? null : (
              <Text
                style={[styles.countdownHint, { color: theme.colors.onCamera }]}
              >
                {countdownHint}
              </Text>
            )}
          </View>
        )}
        {statusLabel === undefined ? null : (
          /* Announced politely: a reader who cannot see the picture is exactly
             the one who needs to be told that it is too dark. */
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.status, { color: theme.colors.onCamera }]}
          >
            {statusLabel}
          </Text>
        )}
        <Text style={[styles.hint, { color: theme.colors.onCamera }]}>
          {hintLabel}
        </Text>
      </View>
    </View>
  );
}
