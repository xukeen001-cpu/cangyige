import type { ElementProfile } from './report/types';
export interface PdfReportSession {
  chart: {
    reference: string;
    birthDate: string;
    birthTime: string;
    birthLocation: string;
    yearPillar: string;
    monthPillar: string;
    dayPillar: string;
    hourPillar: string;
  };
  report: {
    readingEdition?: boolean;
    formatVersion?: string;
    generatedAt: string;
    ruleVersion: string;
    chapters: Array<{
      number: string;
      title: string;
      lead: string;
      elementProfile?: ElementProfile;
      sections: Array<{ heading: string; body: string; badge?: string; bullets?: string[] }>;
    }>;
  };
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 48;
const TOP = 56;
const BOTTOM = 48;

function safeFilenamePart(value: string) {
  return value.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
}

export async function buildReportPdf(session: PdfReportSession, fontBytes: ArrayBuffer | Uint8Array) {
  const [{ PDFDocument, rgb }, fontkitModule] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const fontkit = fontkitModule.default;
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const normalizedFont = fontBytes instanceof ArrayBuffer ? new Uint8Array(fontBytes) : Uint8Array.from(fontBytes);
  const font = await document.embedFont(normalizedFont, { subset: false });
  document.setTitle(`藏易閣八字命書 - ${session.chart.reference}`);
  document.setAuthor("藏易閣");
  document.setSubject("八字命盤、大運與流年專屬命書");
  document.setCreator("藏易閣八字命書");

  const ink = rgb(0.10, 0.22, 0.21);
  const green = rgb(0.19, 0.43, 0.39);
  const clay = rgb(0.63, 0.34, 0.24);
  const muted = rgb(0.36, 0.43, 0.41);
  const pale = rgb(0.91, 0.95, 0.93);
  const line = rgb(0.80, 0.84, 0.81);
  const pages: Array<ReturnType<typeof document.addPage>> = [];
  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  pages.push(page);
  let y = PAGE_HEIGHT - TOP;

  const usableWidth = PAGE_WIDTH - MARGIN_X * 2;
  const lineWidth = (text: string, size: number) => font.widthOfTextAtSize(text, size);
  const splitLines = (value: string, size: number, maxWidth = usableWidth) => {
    const result: string[] = [];
    for (const paragraph of String(value || "").split(/\r?\n/)) {
      if (!paragraph) {
        result.push("");
        continue;
      }
      let current = "";
      for (const character of Array.from(paragraph)) {
        const candidate = current + character;
        if (current && lineWidth(candidate, size) > maxWidth) {
          if (session.report.readingEdition && /^[，。！？；：、」』）]$/.test(character) && current.length > 1) {
            result.push(current.slice(0,-1));
            current = current.slice(-1) + character;
            continue;
          }
          result.push(current.trimEnd());
          current = character.trimStart();
        } else {
          current = candidate;
        }
      }
      if (current) result.push(current.trimEnd());
    }
    return result;
  };
  const newPage = () => {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    y = PAGE_HEIGHT - TOP;
  };
  const ensure = (height: number) => {
    if (y - height < BOTTOM) newPage();
  };
  const paragraph = (value: string, options: { size?: number; lineHeight?: number; color?: typeof ink; indent?: number; gap?: number } = {}) => {
    const scale = session.report.readingEdition ? 1.18 : 1;
    const size = (options.size ?? 10.4) * scale;
    const lineHeight = (options.lineHeight ?? 17) * scale;
    const indent = options.indent ?? 0;
    const lines = splitLines(value, size, usableWidth - indent);
    for (const text of lines) {
      ensure(lineHeight);
      if (text) page.drawText(text, { x: MARGIN_X + indent, y: y - size, size, font, color: options.color ?? muted });
      y -= lineHeight;
    }
    y -= options.gap ?? 5;
  };
  const divider = () => {
    ensure(12);
    page.drawLine({ start: { x: MARGIN_X, y: y - 4 }, end: { x: PAGE_WIDTH - MARGIN_X, y: y - 4 }, thickness: 0.7, color: line });
    y -= 13;
  };
  const heading = (value: string, size = 15, color = ink) => {
    const lines = splitLines(value, size);
    ensure(lines.length * (size + 6) + 5);
    for (const text of lines) {
      page.drawText(text, { x: MARGIN_X, y: y - size, size, font, color });
      y -= size + 6;
    }
    y -= 3;
  };

  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 168, width: PAGE_WIDTH, height: 168, color: pale });
  page.drawText("藏易閣", { x: MARGIN_X, y: PAGE_HEIGHT - 72, size: 15, font, color: clay });
  page.drawText("八字命書", { x: MARGIN_X, y: PAGE_HEIGHT - 120, size: 31, font, color: ink });
  page.drawText("命盤 · 大運 · 流年 · 人生時間軸", { x: MARGIN_X, y: PAGE_HEIGHT - 148, size: 10.5, font, color: green });
  y = PAGE_HEIGHT - 198;
  paragraph(`出生資料：${session.chart.birthDate} ${session.chart.birthTime}｜${session.chart.birthLocation}`, { size: 10.5, color: ink, gap: 2 });
  paragraph(`四柱：${session.chart.yearPillar}、${session.chart.monthPillar}、${session.chart.dayPillar}、${session.chart.hourPillar}`, { size: 10.5, color: ink, gap: 2 });
  paragraph(`命盤資料代號：${session.chart.reference}${session.report.formatVersion==='V2.1'?'｜V2.1':''}`, { size: 9, color: muted, gap: 10 });

  for (const chapter of session.report.chapters) {
    ensure(chapter.elementProfile ? 330 : session.report.readingEdition ? 140 : 72);
    divider();
    page.drawText(chapter.number, { x: MARGIN_X, y: y - 16, size: 12, font, color: clay });
    const chapterX = MARGIN_X + Math.max(44, lineWidth(chapter.number, 12) + 14);
    const chapterLines = splitLines(chapter.title, 19, PAGE_WIDTH - MARGIN_X - chapterX);
    for (const [index, text] of chapterLines.entries()) {
      page.drawText(text, { x: chapterX, y: y - 19 - index * 25, size: 19, font, color: ink });
    }
    y -= Math.max(32, chapterLines.length * 25);
    paragraph(chapter.lead, { size: 10.5, lineHeight: 17.5, color: green, gap: 9 });

    if (chapter.elementProfile) {
      // Same qualitative levels and palette as ElementEnergy; no invented scores.
      const colors = {wood: '#365f4b', fire: '#a24735', earth: '#8b6739', metal: '#e2e7e5', water: '#294c69'};
      const hex = (value: string) => rgb(parseInt(value.slice(1,3),16)/255, parseInt(value.slice(3,5),16)/255, parseInt(value.slice(5,7),16)/255);
      ensure(190);
      for (const element of chapter.elementProfile.elements) {
        page.drawText(element.label, {x:MARGIN_X,y:y-15,size:13,font,color:ink});
        page.drawRectangle({x:MARGIN_X+34,y:y-17,width:340,height:13,color:hex('#e6dfd1')});
        page.drawRectangle({x:MARGIN_X+34,y:y-17,width:340*element.level/5,height:13,color:hex(colors[element.key]),borderColor:hex(element.key==='metal'?'#9b8558':colors[element.key]),borderWidth:0.6});
        page.drawText(element.levelLabel,{x:MARGIN_X+390,y:y-15,size:12,font,color:ink});
        y-=31;
      }
      paragraph('五級相對強弱示意，非百分比。', {size:9,gap:10});
    }

    for (const section of chapter.sections) {
      ensure(58);
      if (section.badge) {
        const badgeText = ` ${section.badge} `;
        const badgeWidth = lineWidth(badgeText, 8.3) + 8;
        page.drawRectangle({ x: MARGIN_X, y: y - 15, width: badgeWidth, height: 17, color: pale });
        page.drawText(badgeText, { x: MARGIN_X + 4, y: y - 11.5, size: 8.3, font, color: green });
        y -= 24;
      }
      heading(section.heading, 13.5);
      if (section.body) paragraph(section.body, { size: 10.3, lineHeight: 17.2, gap: 4 });
      for (const bullet of section.bullets || []) paragraph(`• ${bullet}`, { size: 10, lineHeight: 16.5, indent: 6, gap: 1 });
      y -= 5;
    }
  }

  for (const [index, currentPage] of pages.entries()) {
    currentPage.drawLine({ start: { x: MARGIN_X, y: 31 }, end: { x: PAGE_WIDTH - MARGIN_X, y: 31 }, thickness: 0.6, color: line });
    currentPage.drawText("藏易閣 八字命書", { x: MARGIN_X, y: 17, size: 7.5, font, color: muted });
    const pageNumber = `${index + 1} / ${pages.length}`;
    currentPage.drawText(pageNumber, { x: PAGE_WIDTH - MARGIN_X - lineWidth(pageNumber, 7.5), y: 17, size: 7.5, font, color: muted });
  }

  return document.save();
}

export async function createReportPdfDownload(session: PdfReportSession) {
  const response = await fetch(session.report.readingEdition ? "/fonts/NotoSansTC-Regular-V21.ttf" : "/fonts/NotoSansTC-VF.ttf");
  if (!response.ok) throw new Error("PDF 繁體中文字型載入失敗，請稍後再試。");
  const bytes = await buildReportPdf(session, await response.arrayBuffer());
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const reference = safeFilenamePart(session.chart.reference) || "命書";
  return { url, filename: `藏易閣-八字命書-${reference}.pdf` };
}
