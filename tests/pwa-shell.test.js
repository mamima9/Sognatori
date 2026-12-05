import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

test("PWA shell exposes mobile viewport, install manifest and app theme metadata", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const manifest = JSON.parse(await readFile(new URL("../public/manifest.json", import.meta.url), "utf8"));
  assert.match(html, /name="viewport"[^>]+width=device-width/);
  assert.match(html, /rel="manifest" href="\/manifest\.json"/);
  assert.match(html, /name="theme-color" content="#0f172a"/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#0f172a");
  for (const icon of manifest.icons) {
    const iconPath = resolve(new URL("../public/", import.meta.url).pathname, icon.src.replace(/^\//, ""));
    const file = await stat(iconPath).catch(() => null);
    assert.ok(file?.isFile() && file.size > 0, `Missing PWA icon: ${icon.src}`);
  }
});
