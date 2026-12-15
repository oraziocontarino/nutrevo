/**
 * Unmounts whatever a test rendered, so one test's hook cannot keep a timer alive
 * into the next one — which is exactly the defect several of these tests are about.
 */
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { clearApiErrorListeners } from "@nutrevo/api-client";

afterEach(() => {
  cleanup();
  clearApiErrorListeners();
});
