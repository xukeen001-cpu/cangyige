import { describe, expect, it } from 'vitest';
import { FREE_REPORT_CASES, makeFreeReportChart } from './free-report-v1-5.fixtures';
// @ts-expect-error Existing server modules are plain JavaScript.
import { generateReportV2 } from './report-v2.mjs';
// @ts-expect-error Existing server modules are plain JavaScript.
import { analyzePaidChart, analyzePrivateChart, PAID_REPORT_FORMAT_VERSION } from './private-analysis.mjs';
import type { ReportV2 } from '../src/lib/report-v2';
import { reportV2ForPdf } from '../src/lib/report-v2';
import { mkdirSync, writeFileSync } from 'node:fs';

describe('V2 isolated presentation adapter', () => {
  for (const entry of FREE_REPORT_CASES) {
    it(`${entry[0]} retains V1, exact free elements and deterministic timeline`, () => {
      const chart = makeFreeReportChart(entry);
      const snapshot = JSON.stringify(chart);
      const before = analyzePaidChart(chart, 2026);
      const report: ReportV2 = generateReportV2(chart, 2026);
      const after = analyzePaidChart(chart, 2026);
      expect(after.chapters).toEqual(before.chapters);
      expect(after.formatVersion).toBe(PAID_REPORT_FORMAT_VERSION);
      expect(JSON.stringify(chart)).toBe(snapshot);
      expect(report.status).toBe('admin-preview');
      expect(report.elementProfile).toEqual(analyzePrivateChart(chart, 2026).elementProfile);
      expect(report.chapters).toHaveLength(15);
      const sections = report.chapters.flatMap(c => c.sections);
      expect(new Set(sections.map(s => s.section_id)).size).toBe(sections.length);
      expect(sections.every(s => s.source_refs.length > 0 || s.gaps.length > 0)).toBe(true);
      const years = report.chapters.find(c => c.chapter_id === 'years')!.sections;
      expect(years.map(s => s.section_id)).toEqual([2026,2027,2028,2029,2030].map(y => `year-${y}`));
      expect(new Set(years.map(s => s.summary)).size).toBeGreaterThan(1);
      expect(report.gaps).toContain('SOURCE_DOCUMENT_RULE_MAPPING_PENDING');
      const pdf = reportV2ForPdf(report);
      expect(pdf.report.chapters).toHaveLength(report.chapters.length);
      for (const [i, chapter] of report.chapters.entries()) {
        for (const [j, section] of chapter.sections.entries()) {
          const projected = pdf.report.chapters[i].sections[j];
          const renderedText = [projected.body, ...projected.bullets].join('\n');
          for (const text of [section.headline, section.summary, section.current_luck_effect, section.year_effect,
            ...section.key_points, ...section.life_manifestations, ...section.suggestions, ...section.cautions]) {
            // V2.1 represents these five levels as bars, not duplicated x/5 text.
            if(chapter.chapter_id==='elements'&&/[（(][1-5][／/][5][）)]/.test(text)){
              expect(pdf.report.chapters[i].elementProfile).toEqual(report.elementProfile);
              continue;
            }
            if (text) expect(renderedText).toContain(text);
          }
          for(const text of section.rule_basis) expect(JSON.stringify(pdf.report.chapters)).toContain(text);
        }
      }
      if (process.env.V2_WRITE_SAMPLES === '1') {
        const folder = 'docs/review/bazi-report-v2/samples';
        mkdirSync(folder, { recursive: true });
        writeFileSync(`${folder}/${entry[0]}.json`, JSON.stringify(report, null, 2) + '\n', 'utf8');
      }
      if (report.currentLuck) expect(chart.majorLuckCycles).toContainEqual(report.currentLuck);
      if (report.nextLuck) expect(chart.majorLuckCycles).toContainEqual(report.nextLuck);
    });
  }
  it('preserves 1994 Tainan acceptance pillars', () => {
    const chart = makeFreeReportChart(FREE_REPORT_CASES[0]);
    expect([chart.yearPillar, chart.monthPillar, chart.dayPillar, chart.hourPillar]).toEqual(['甲戌','己巳','庚戌','庚辰']);
    const report = generateReportV2(chart, 2026);
    expect(report.currentLuck.pillar).toBe('壬申');
    expect(report.nextLuck.pillar).toBe('癸酉');
  });
  it('does not present adult income or spouse headings to a young child', () => {
    const report: ReportV2 = generateReportV2(makeFreeReportChart(FREE_REPORT_CASES[6]), 2026);
    expect(report.chapters.find(c => c.chapter_id === 'wealth')!.title).toBe('家庭支持與成長資源');
    expect(report.chapters.find(c => c.chapter_id === 'relationships')!.title).toBe('互動與安全感');
    const nearTerm = report.chapters.slice(0, 12).map(c => c.title + c.sections.map(s => s.title).join('')).join('');
    expect(nearTerm).not.toMatch(/伴侶|創業|婚姻|收入型態/);
  });
  it('rejects inconsistent reference years rather than mixing timelines', () => {
    const chart = makeFreeReportChart(FREE_REPORT_CASES[0]);
    expect(() => generateReportV2(chart, 2027)).toThrow('年份不一致');
    expect(() => generateReportV2(chart, NaN)).toThrow('有效');
  });
});
