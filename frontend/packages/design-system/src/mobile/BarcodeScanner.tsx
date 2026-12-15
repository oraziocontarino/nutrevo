/**
 * BarcodeScanner — the one component whose platform difference reaches the
 * implementation. Same name and same props as the web twin
 * (`onDetected(barcode)`), different machinery: `expo-camera` here,
 * `BarcodeDetector` there, with an image upload as the web's fallback.
 *
 * `uploadLabel` is accepted and ignored on purpose, so the prop list stays
 * identical: on a phone the camera is always available, so there is nothing to
 * fall back to.
 *
 * The permission is asked for **only** when `isActive` turns true — never on
 * mount, never on a screen the user has not opened. A refusal is reported
 * through `onError` and draws nothing: it must not crash and must not loop.
 *
 * The camera is released whenever `isActive` turns false and on unmount,
 * because `CameraView` is simply not rendered then. A camera left on is a
 * defect that is only noticed on the user's own phone, which is to say late.
 */
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from "expo-camera";
import { radii } from "../tokens";
import { useTheme } from "./themeContext";

export type BarcodeScannerProps = {
  /** Called once, with the first barcode read. The scanner then stops. */
  readonly onDetected: (barcode: string) => void;
  /** Camera refused, or unreadable. */
  readonly onError: (error: Error) => void;
  /** The camera is asked for only while this is true. */
  readonly isActive: boolean;
  /** Accessible name of the live preview, e.g. "Inquadra il codice a barre". */
  readonly videoLabel: string;
  /** Accepted for parity with the web twin, and ignored: there is no upload here. */
  readonly uploadLabel: string;
};

/** The five symbologies a pet-food label carries. Same five as the web twin. */
const FORMATS: readonly BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
];

const styles = StyleSheet.create({
  // The viewfinder's own geometry: the 4:3 the camera sensor delivers.
  root: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    overflow: "hidden",
  },
  camera: { flex: 1 },
});

export function BarcodeScanner({
  onDetected,
  onError,
  isActive,
  videoLabel,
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
    </View>
  );
}
