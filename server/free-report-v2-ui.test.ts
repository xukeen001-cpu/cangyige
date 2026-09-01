import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const appSource = readFileSync(resolve("src/App.tsx"), "utf8");
const styles = readFileSync(resolve("src/free-report-v2.css"), "utf8");

describe("免費排盤 V2 UI 驗收", () => {
  it("首頁第一屏以免費排盤為主要 CTA，NT$399 只是次要入口", () => {
    expect(appSource).toContain("看懂自己的八字");
    expect(appSource).toContain('className="primary-button" href="#birth-form">立即免費排盤');
    expect(appSource).toContain('className="free-v2-secondary"');
    expect(appSource.indexOf("<Hero />")).toBeLessThan(appSource.lastIndexOf("<HomeBookSpotlight />"));
  });

  it("專業四柱固定四欄，390px 斷點仍不會把頁面撐出橫向滾動", () => {
    expect(styles).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(styles).toContain("@media (max-width: 390px)");
    expect(styles).toContain(".professional-pillar { padding-inline: 2px; }");
    expect(styles).toContain(".major-luck-timeline { grid-auto-columns: 104px; }");
  });

  it("干支作用與流年展開區有適合手指的點擊高度", () => {
    expect(styles).toMatch(/\.relation-row summary[\s\S]*?min-height: 68px/);
    expect(styles).toMatch(/\.current-annual-details > summary[\s\S]*?min-height: 74px/);
  });

  it("五行顏色只有一套低飽和 design token", () => {
    for (const element of ["wood", "fire", "earth", "metal", "water"]) {
      expect(styles).toContain(`--element-${element}:`);
      expect(styles).toContain(`.element-${element}`);
    }
    expect(appSource).toContain("<ElementPillar pillar={luck.pillar}");
    expect(appSource).toContain("element-${pillar.stemElement}");
    expect(appSource).toContain("element-${hidden.element}");
  });
});
