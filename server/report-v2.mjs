import { paidReportSource } from './private-analysis.mjs';
import { editReportV2 } from './report-v2-editorial.mjs';

// Presentation adapter only. No persistence, redemption, element scoring or new rules.
const unique = (values = []) => [...new Set(values.filter(Boolean))];
const section = (id, title, summary = '', extra = {}) => ({
  section_id: id, title, headline: '', summary, key_points: [], rule_basis: [],
  life_manifestations: [], current_luck_effect: '', year_effect: '', suggestions: [],
  cautions: [], source_rule_ids: [], source_refs: [], gaps: [], ...extra,
});
const chapter = (id, number, title, sections, headline = '') => ({
  chapter_id: id, number, title, headline, sections,
});
const fromV1 = (id, value, ref) => section(id, value.heading, value.body, {
  key_points: unique(value.bullets), source_refs: [ref],
  gaps: ['SOURCE_DOCUMENT_RULE_MAPPING_PENDING'],
});

export function generateReportV2(chart, targetYear = chart?.input?.targetYear, preparedSource = null) {
  if (!Number.isInteger(targetYear) || targetYear < 1900 || targetYear > 2200) {
    throw new Error('請提供有效的解讀年份。');
  }
  if (targetYear !== chart?.input?.targetYear) {
    throw new Error('解讀年份與命盤年份不一致，請重新排盤。');
  }
  const source = preparedSource || paidReportSource(chart, targetYear);
  const { free, v1 } = source;
  const minor = free.lifeStage.isMinor;
  const natal = free.allFeatures.filter(f => f.level !== 'CURRENT_TRIGGER');
  const core = v1.chapters.find(c => c.number === '01');
  const life = v1.chapters.find(c => c.number === '02');
  const lifestyle = v1.chapters.find(c => c.number === '04');
  if (!core || !life || !lifestyle) throw new Error('既有命書結構不相容，停止 V2 生成。');
  const luckSection = (cycle, id) => {
    if (!cycle) return section(id, '尚無可用的大運資料', '', { gaps: ['LUCK_DATA_UNAVAILABLE'] });
    const index = chart.majorLuckCycles.findIndex(c => c.index === cycle.index);
    const reading = source.luck[index];
    return section(id, `${cycle.pillar}大運｜${cycle.startDate}—${cycle.endDate}`, reading.body, {
      key_points: reading.bullets.slice(0, 2), cautions: reading.bullets.slice(2),
      source_refs: ['private-analysis.mjs:paidLuckSections', 'private-analysis.mjs:buildLuckOutlooks'],
      gaps: ['LUCK_DOMAIN_DEPTH_PENDING', 'SOURCE_DOCUMENT_RULE_MAPPING_PENDING'],
    });
  };
  const annual = source.years.map(({ year, analysis, reading }) => section(
    `year-${year}`, `${year} 年・${analysis.pillar}`, reading.body, {
      headline: analysis.candidates[0]?.headline || '',
      key_points: reading.bullets.slice(0, 3), suggestions: reading.bullets.slice(3),
      source_refs: ['private-analysis.mjs:annualCandidates', 'private-analysis.mjs:detailedYearSection'],
      gaps: ['YEAR_SEPARATE_DOMAINS_PENDING', 'SOURCE_DOCUMENT_RULE_MAPPING_PENDING'],
    },
  ));
  const traits = natal.map(f => section(`trait-${f.feature_id}`, f.display_name, f.free_summary, {
    key_points: unique([f.strength_summary]), cautions: unique([f.risk_summary]),
    source_rule_ids: f.triggered_rule_ids,
    source_refs: ['private-analysis.mjs:normalizeNatalFeatures'],
  }));
  const patterns = natal.filter(f => f.risk_summary).slice(0, 3).map(f => section(
    `pattern-${f.feature_id}`, f.display_name, f.risk_summary, {
      rule_basis: [f.strength_summary], source_rule_ids: f.triggered_rule_ids,
      source_refs: ['private-analysis.mjs:normalizeNatalFeatures'],
      gaps: ['PATTERN_SITUATION_AND_ACTION_PENDING'],
    },
  ));
  if (patterns.length < 3) patterns.push(section('pattern-gap', '待補足有依據的觀察', '', {
    gaps: ['FEWER_THAN_THREE_SUPPORTED_PATTERNS'],
  }));
  const chapters = [
    chapter('overview', '01', '先看懂這份屬於你的命書', [
      section('overview-core', free.core.title, free.core.summary, {
        key_points: free.selectedFeatures.slice(0, 3).map(f => f.free_summary),
        rule_basis: free.core.basis, source_rule_ids: free.core.triggered_rule_ids,
        source_refs: ['private-analysis.mjs:coreReading', 'private-analysis.mjs:selectFreeFeatures'],
      }),
      section('overview-time', `${targetYear} 年的生活階段`, free.lifeStage.label, {
        current_luck_effect: free.currentStage.overall,
        key_points: source.nextLuck ? [`下一個大運交接：${source.nextLuck.startDate}，進入${source.nextLuck.pillar}大運。`] : [],
        source_refs: ['private-analysis.mjs:lifeStageForYear', 'private-analysis.mjs:futureWindow'],
      }),
    ]),
    chapter('elements', '02', '你的五行能量分布', [section('element-map', '看懂能量的相對分布', free.elementProfile.summary, {
      key_points: free.elementProfile.elements.map(e => `${e.label}：${e.levelLabel}（${e.level}／5）`),
      rule_basis: [free.elementProfile.method], cautions: [free.elementProfile.reminder],
      source_refs: ['element-profile.mjs:buildElementProfile'],
    })]),
    chapter('useful', '03', '讓你更順手的力量', [fromV1('useful-reading', core.sections[3], 'private-analysis.mjs:usefulElementReading')]),
    chapter('personality', '04', '你的優勢，也有需要付出的代價', traits),
    chapter('wealth', '05', minor ? '家庭支持與成長資源' : '收入與金錢的安排', [fromV1('wealth-reading', life.sections[1], 'private-analysis.mjs:paidLifeSections')]),
    chapter('career', '06', minor ? '學習方式與能力發展' : '適合你的工作方式', [fromV1('career-reading', life.sections[0], 'private-analysis.mjs:paidLifeSections')]),
    chapter('relationships', '07', minor ? '互動與安全感' : '關係裡真正重要的事', [fromV1('relationship-reading', life.sections[2], 'private-analysis.mjs:paidLifeSections')]),
    chapter('current-luck', '08', '目前這一步大運', [luckSection(source.currentLuck, 'current-luck-reading')]),
    chapter('next-luck', '09', '下一步大運，重點如何改變', [luckSection(source.nextLuck, 'next-luck-reading')]),
    chapter('years', '10', `${targetYear}—${targetYear + 4} 年的方向`, annual),
    chapter('patterns', '11', '值得留意的反覆模式', patterns),
    chapter('actions', '12', '接下來十二個月的行動整理', [section('actions-pending', '先整理已經有依據的行動', '', {
      suggestions: source.years[0].reading.bullets.slice(3),
      source_refs: ['private-analysis.mjs:detailedYearSection'],
      cautions: ['這是年度方向，不是逐月事件預測。'],
      gaps: ['TWELVE_MONTH_ACTION_EDITORIAL_PENDING'],
    })]),
    chapter('luck-table', 'A', '附錄｜大運時間表', chart.majorLuckCycles.map(c => section(
      `luck-${c.index}`, `${c.pillar}大運`, `${c.startDate}—${c.endDate}`, {
        source_refs: ['bazi/engine.ts:calculateBazi'],
      },
    ))),
    chapter('technical', 'B', '附錄｜命盤與解讀依據', [
      fromV1('technical-chart', core.sections[0], 'private-analysis.mjs:analyzePaidChart'),
      fromV1('technical-structure', core.sections[2], 'private-analysis.mjs:calculateStructure'),
    ]),
    chapter('tradition', 'C', '附錄｜傳統文化與日常偏好', lifestyle.sections.slice(0, 3).map((s, i) => fromV1(
      `tradition-${i}`, s, 'private-analysis.mjs:paidLifestyleSections / luckyNumberReading',
    ))),
  ];
  editReportV2(chapters, source, chart, targetYear);
  const seen = new Set();
  const duplicates = new Set();
  for (const s of chapters.flatMap(c => c.sections)) {
    for (const text of [s.summary, ...s.key_points, ...s.suggestions, ...s.cautions]) {
      if (!text) continue;
      if (seen.has(text)) duplicates.add(text);
      seen.add(text);
    }
  }
  return {
    report_version: 2, status: 'admin-preview', generatedAt: v1.generatedAt,
    ruleVersion: v1.ruleVersion, targetYear, chart, elementProfile: free.elementProfile,
    currentLuck: source.currentLuck, nextLuck: source.nextLuck, chapters,
    gaps: unique([...chapters.flatMap(c => c.sections.flatMap(s => s.gaps)), ...free.interpretationAudit.ruleGaps]),
    audit: {
      warnings: ['V2 管理員驗收版，尚未切換普通付費客戶。', '大運沿用既有年度取值；交運年須保留實際交運日期。', '來源識別沿用程式既有標記，不代表已逐條核對原始 Word 規則。'],
      duplicateSentences: [...duplicates],
    },
  };
}
