/**
 * The one place in the web app that decides how a failed request *looks*.
 *
 * The error middleware runs on React Native too: it has no DOM and no toast
 * library, so it only says **what happened** — an `ApiErrorEvent` with an outcome
 * and a message key. This component subscribes with `useApiErrorListener` and turns
 * that key into an `Alert` of the design system. Mobile registers its own.
 *
 * Whitelisted errors never arrive here: the form, the hook or the screen that
 * declared them in `whitelist.ts` is showing them where they belong.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert } from "@nutrevo/design-system/web";
import { useApiErrorListener } from "@nutrevo/business-logic";
import type { ApiErrorEvent } from "@nutrevo/api-client";
import { it, translate } from "../i18n/it";
import { paths } from "./paths";
import "./ApiErrorBridge.css";

/** How long a notice stays before it goes on its own, in milliseconds. */
const DISMISS_AFTER_MS = 8_000;

type Notice = {
  readonly id: number;
  readonly tone: "error" | "warning";
  readonly title: string;
};

export function ApiErrorBridge() {
  const navigate = useNavigate();
  const [notices, setNotices] = useState<readonly Notice[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setNotices((current) => current.filter((notice) => notice.id !== id));
  }, []);

  const onError = useCallback(
    (event: ApiErrorEvent) => {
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
      if (event.outcome === "session-ended") {
        void navigate(paths.login);
      }
    },
    [navigate],
  );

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
      }, DISMISS_AFTER_MS),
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
    <div className="nvw-ApiErrorBridge">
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
    </div>
  );
}
