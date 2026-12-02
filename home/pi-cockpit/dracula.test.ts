import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.resolve("@earendil-works/pi-coding-agent")));
const { loadThemeFromPath } = await import(pathToFileURL(join(root, "modes/interactive/theme/theme.js")).href);
const path = join(dirname(fileURLToPath(import.meta.url)), "dracula.json");

test("Dracula covers every Pi theme role and validates in the actual Pi loader", () => {
  const theme = loadThemeFromPath(path, "truecolor");
  assert.equal(theme.name, "dracula"); assert.equal(theme.appearance, "dark");
  const spec = JSON.parse(readFileSync(path, "utf8"));
  const builtin = JSON.parse(readFileSync(join(root, "modes/interactive/theme/dark.json"), "utf8"));
  assert.deepEqual(Object.keys(spec.colors).sort(), Object.keys(builtin.colors).sort());
  for (const role of Object.keys(spec.colors)) assert.ok(theme.colors[role], role);
  assert.equal(spec.vars.background, "#282a36"); assert.equal(spec.vars.purple, "#bd93f9");
  assert.match(theme.fg("accent", "test"), /\x1b\[38;2;189;147;249m/);
  assert.match(theme.fg("success", "test"), /\x1b\[38;2;80;250;123m/);
  assert.match(theme.fg("error", "test"), /\x1b\[38;2;255;85;85m/);
  assert.match(theme.fg("warning", "test"), /\x1b\[38;2;241;250;140m/);
  assert.ok(loadThemeFromPath(path, "256").fg("accent", "test").includes("test"));
});

test("Nix settings merge selects Dracula while preserving unrelated model and provider fields", () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "pi-cockpit-config.nix"), "utf8");
  const start = source.indexOf('--argjson packages "$packages" \'');
  assert.ok(start >= 0);
  const script = source.slice(start + '--argjson packages "$packages" \''.length).split('\' "$settings"')[0];
  const input = { theme: "system", defaultModel: "synthetic-model", providerOptions: { synthetic: "preserve" }, extensions: ["existing"], packages: ["existing-package"] };
  const output = JSON.parse(execFileSync(process.env.TEST_JQ ?? "jq", ["--argjson", "extensions", '["managed"]', "--argjson", "packages", '["managed-package"]', script], { input: JSON.stringify(input), encoding: "utf8" }));
  assert.deepEqual(output, { ...input, theme: "dracula", extensions: ["existing", "managed"], packages: ["existing-package", "managed-package"] });
});
