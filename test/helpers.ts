import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { vi } from "vitest";

/** Fresh temp data dir per test and fresh module graph, so the store points at it. */
export function freshProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hcb-test-"));
  fs.mkdirSync(path.join(dir, "data"));
  vi.resetModules();
  vi.stubEnv("STORE_DRIVER", "csv");
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  return dir;
}
