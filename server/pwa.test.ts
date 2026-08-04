import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("可安装 PWA", () => {
  const manifest = JSON.parse(readFileSync(resolve("public/manifest.webmanifest"), "utf8"));
  const serviceWorker = readFileSync(resolve("public/sw.js"), "utf8");
  const html = readFileSync(resolve("index.html"), "utf8");

  it("提供独立显示模式、主题色和应用图标", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.theme_color).toBe("#123f46");
    expect(manifest.background_color).toBe("#f7f3e8");
    expect(manifest.icons).toHaveLength(2);
    expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === "maskable")).toBe(true);
  });

  it("注册应用清单并提供离线壳", () => {
    expect(html).toContain('rel="manifest"');
    expect(serviceWorker).toContain("APP_SHELL");
    expect(serviceWorker).toContain('url.pathname.startsWith("/api/")');
  });
});
