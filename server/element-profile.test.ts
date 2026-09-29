import { calculateBazi } from "../src/lib/bazi/engine";
import { analyzePrivateChart, analyzePaidChart, __privateTestOnly } from "./private-analysis.mjs";
import { buildElementProfile } from "./element-profile.mjs";
const input={birthDate:"1994-05-24",birthTime:"08:35",birthLocation:"臺灣臺南",latitude:22.9999,longitude:120.2056,timezone:"Asia/Taipei",gender:"male" as const,useTrueSolarTime:true,targetYear:2026,coordinateSource:"city-center" as const};
describe("五行輸出適配，不改正式判斷",()=>{
 it.each(["1994-05-24","1988-12-10","2020-03-15"])("五級資料完整且喜忌與 399 一致：%s",birthDate=>{
  const chart=calculateBazi({...input,birthDate});
  const free=analyzePrivateChart(chart,2026).elementProfile;
  const structure=__privateTestOnly.calculateStructure(chart);
  expect(free.elements.map(x=>x.key)).toEqual(["wood","fire","earth","metal","water"]);
  expect(free.elements.every(x=>x.level>=1&&x.level<=5)).toBe(true);
  expect(free.primary).toBe(structure.favorable[0]);
  expect(free.avoid).toBe(structure.adverse[0]);
  const labels={wood:"木",fire:"火",earth:"土",metal:"金",water:"水"};
  const paid=JSON.stringify(analyzePaidChart(chart,2026));
  expect(paid).toContain("第一用神："+labels[free.primary]);
  expect(paid).toContain("第二喜神："+labels[free.secondary]);
  expect(paid).toContain("最需節制："+labels[free.avoid]);
  expect(JSON.stringify(free)).not.toMatch(/\d+%/);
 });
 it("臺南原四柱與既有喜忌不变",()=>{
  const chart=calculateBazi(input);
  expect([chart.yearPillar,chart.monthPillar,chart.dayPillar,chart.hourPillar]).toEqual(["甲戌","己巳","庚戌","庚辰"]);
  const profile=analyzePrivateChart(chart,2026).elementProfile;
  expect([profile.primary,profile.secondary,profile.avoid]).toEqual(["wood","water","fire"]);
  expect(profile.special.some(s=>s.name==="魁罡")).toBe(true);
 });
 it("資料缺失不補造；平均分布不強迫排出最強最弱",()=>{
  expect(buildElementProfile({scores:{},total:0},{})).toBeNull();
  const p=buildElementProfile({scores:{wood:1,fire:1,earth:1,metal:1,water:1},total:5,favorable:["wood","water"],adverse:["fire"]},{primary:"wood",secondary:"water",avoid:"fire"});
  expect(p.elements.every(e=>e.levelLabel==="中等")).toBe(true);
  expect(p.heavy).toEqual([]);
 });
});
