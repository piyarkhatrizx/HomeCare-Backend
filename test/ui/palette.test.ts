import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STATUS_COLORS, isStatusColor } from "@/lib/palette";

const css = fs.readFileSync("styles/tokens.css", "utf8");
const [light, dark] = css.split(/^\.dark\s*\{/m);

function vars(block: string) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("status palette", () => {
  it("has exactly the 10 names and validates them", () => {
    expect(STATUS_COLORS).toHaveLength(10);
    expect(isStatusColor("teal")).toBe(true);
    expect(isStatusColor("magenta")).toBe(false);
    expect(isStatusColor(undefined)).toBe(false);
  });

  for (const [name, block] of [["light", light], ["dark", dark]] as const) {
    describe(name, () => {
      const v = vars(block);
      it("defines bg and fg for every color", () => {
        for (const c of STATUS_COLORS) {
          expect(v[`tag-${c}-bg`], `${c} bg`).toBeTruthy();
          expect(v[`tag-${c}-fg`], `${c} fg`).toBeTruthy();
        }
      });
      it("meets WCAG AA (4.5:1) for every tag", () => {
        for (const c of STATUS_COLORS) expect(contrast(v[`tag-${c}-bg`], v[`tag-${c}-fg`]), c).toBeGreaterThanOrEqual(4.5);
      });
      it("text, muted text and accent button text are readable on the page", () => {
        expect(contrast(v.text, v.bg)).toBeGreaterThanOrEqual(7);
        expect(contrast(v["text-muted"], v.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(v["accent-text"], v.accent)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});

describe("tokens", () => {
  it("no color literals outside tokens.css", () => {
    const hex = /#[0-9a-fA-F]{3,8}\b/;
    const skip = new Set(["node_modules", ".next", "data"]);
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?|css)$/.test(entry.name) && full !== path.join("styles", "tokens.css") && hex.test(fs.readFileSync(full, "utf8"))) hits.push(full);
      }
    };
    for (const dir of ["app", "components", "lib", "styles"]) walk(dir);
    expect(hits.filter((f) => !f.endsWith("tokens.css"))).toEqual([]);
  });
});
