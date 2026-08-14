import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { buildReportPdf, type PdfReportSession } from "../src/lib/report-pdf";

const sample: PdfReportSession = {
  chart: {
    reference: "PDF-TEST-001",
    birthDate: "1994-05-24",
    birthTime: "08:35",
    birthLocation: "臺灣臺南",
    yearPillar: "甲戌",
    monthPillar: "己巳",
    dayPillar: "庚戌",
    hourPillar: "庚辰",
  },
  report: {
    generatedAt: "2026-08-14T00:00:00.000Z",
    ruleVersion: "399 高價值八字命書 V1.1",
    chapters: [{
      number: "卷首",
      title: "卷首語",
      lead: "命理不是替你決定人生，而是協助你看懂自己的節奏。",
      sections: [{ heading: "閱讀方式", body: "先看命盤，再看大運與流年。", bullets: ["今年先穩住節奏。", "下一步大運掌握機會。"] }],
    }],
  },
};

describe("399 命書 PDF", () => {
  it("可產生含繁體中文的有效 PDF", async () => {
    const font = await readFile(join(process.cwd(), "public", "fonts", "NotoSansTC-VF.ttf"));
    const bytes = await buildReportPdf(sample, font);
    if (process.env.GENERATE_PDF_SAMPLE === "1") {
      const outputDirectory = join(process.cwd(), "output", "pdf");
      await mkdir(outputDirectory, { recursive: true });
      await writeFile(join(outputDirectory, "藏易閣-399命書-PDF驗收.pdf"), bytes);
    }
    expect(new TextDecoder("latin1").decode(bytes.slice(0, 5))).toBe("%PDF-");
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
    expect(document.getTitle()).toContain("藏易閣八字命書");
  }, 30_000);
});
