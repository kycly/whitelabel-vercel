import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

const requireFromProject = createRequire(import.meta.url);

function resolvedVersion(chain: readonly string[]): string {
  let requireFrom = requireFromProject;
  for (const name of chain) {
    let directory = dirname(requireFrom.resolve(name));
    for (;;) {
      const manifest = join(directory, "package.json");
      if (existsSync(manifest)) {
        const pkg = JSON.parse(readFileSync(manifest, "utf8")) as {
          name?: string;
          version?: string;
        };
        if (pkg.name === name && pkg.version) {
          if (name === chain.at(-1)) return pkg.version;
          requireFrom = createRequire(manifest);
          break;
        }
      }
      const parent = dirname(directory);
      if (parent === directory) throw new Error(`No manifest found for ${name}`);
      directory = parent;
    }
  }
  throw new Error("Expected a non-empty dependency chain");
}

// CI runs this suite after the frozen install. Resolve each dependency from
// its consumer so pnpm's isolated trees cannot conceal a stale nested copy.
it.each([
  { chain: ["next"], minimum: "16.4.6" },
  { chain: ["eslint-config-next"], minimum: "16.4.6" },
  { chain: ["zod"], minimum: "4.6.6" },
  { chain: ["vitest"], minimum: "4.1.12" },
  { chain: ["vite"], minimum: "8.3.5" },
  { chain: ["vitest", "vite"], minimum: "8.3.5" },
  { chain: ["eslint", "cross-spawn"], minimum: "7.1.0" },
  { chain: ["eslint-config-next", "eslint-plugin-react-hooks", "zod"], minimum: "4.6.6" },
  { chain: ["next", "sharp"], minimum: "0.35.5" },
  { chain: ["next", "postcss", "source-map-js"], minimum: "1.2.2" },
  { chain: ["vite", "postcss", "source-map-js"], minimum: "1.2.2" },
  { chain: ["@tailwindcss/postcss", "@tailwindcss/node", "source-map-js"], minimum: "1.2.2" },
])("keeps $chain at or above $minimum", ({ chain, minimum }) => {
  const installed = resolvedVersion(chain);
  expect(installed).toMatch(/^\d+\.\d+\.\d+(?:\+.+)?$/);
  const [major, minor, patch] = installed.split(/[.+]/).map(Number);
  const [minimumMajor, minimumMinor, minimumPatch] = minimum.split(".").map(Number);
  const difference = major - minimumMajor || minor - minimumMinor || patch - minimumPatch;
  expect(difference, `${chain.join(" > ")} resolves to ${installed}`).toBeGreaterThanOrEqual(0);
});
