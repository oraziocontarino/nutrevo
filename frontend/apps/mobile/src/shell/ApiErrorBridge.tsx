/**
 * The one place in the mobile app that decides how a failed request *looks*.
 *
 * The error middleware runs on the web too: it has no DOM, no toast library and
 * no navigator, so it only says **what happened** — an `ApiErrorEvent` with an
 * outcome and a message key. This component subscribes with `useApiErrorListener`
 * and turns that key into the design system's `Alert`. The web registers its own,
 * and the two differ only in where the notice is drawn.
 *
 * It is the design system's `Alert`, not React Native's: `Alert.alert` is a
 * blocking system modal that steals the screen for something the reader did not
 * ask for, it cannot be styled with our tokens, and it has no dismiss affordance
 * we control. The notice sits over the content and goes on its own.
 *
 * Whitelisted errors never arrive here: the form, the hook or the screen that
 * declared them in `whitelist.ts` is showing them where they belong.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert } from "@nutrevo/design-system/mobile";
import { spacing, zIndex } from "@nutrevo/design-system/tokens";
import {
  API_ERROR_DISMISS_AFTER_MS,
  useApiErrorListener,
} from "@nutrevo/business-logic";
import type { ApiErrorEvent } from "@nutrevo/api-client";
import { it, translate } from "../i18n/it";
import { navigationRef } from "./navigationRef";

type Notice = {
  readonly id: number;
  readonly tone: "error" | "warning";
  readonly title: string;
};

export function ApiErrorBridge() {
  const insets = useSafeAreaInsets();
  const [notices, setNotices] = useState<readonly Notice[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setNotices((current) => current.filter((notice) => notice.id !== id));
  }, []);

  const onError = useCallback((event: ApiErrorEvent) => {
    const id = nextId.current;
    nextId.current += 1;
    setNotices((current) => [
      ...current,
      {
        id,
        tone: event.outcome === "service-failure" ? "error" : "warning",
        title: translate.apiError(event.messageKey),
      },
    ]);
    if (event.outcome === "session-ended" && navigationRef.isReady()) {
      navigationRef.navigate("Login");
    }
  }, []);

  useApiErrorListener(onError);

  // Each notice goes on its own, counted from when it appeared: one timer per
  // notice, set once, so a later error does not keep an older notice alive.
  const timed = useRef<ReadonlySet<number>>(new Set());
  useEffect(() => {
    const fresh = notices.filter((notice) => !timed.current.has(notice.id));
    if (fresh.length === 0) {
      return;
    }
    timed.current = new Set([
      ...timed.current,
      ...fresh.map((notice) => notice.id),
    ]);
    const timers = fresh.map((notice) =>
      setTimeout(() => {
        dismiss(notice.id);
      }, API_ERROR_DISMISS_AFTER_MS),
    );
    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, [notices, dismiss]);

  if (notices.length === 0) {
    return null;
  }

  return (
    <View
      style={[styles.root, { top: insets.top + spacing.sm }]}
      pointerEvents="box-none"
    >
      {notices.map((notice) => (
        <Alert
          key={notice.id}
          tone={notice.tone}
          title={notice.title}
          onDismiss={() => {
            dismiss(notice.id);
          }}
          dismissLabel={it.app.dismissAlert}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    gap: spacing.sm,
    zIndex: zIndex.toast,
  },
});
