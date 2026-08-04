import { Temporal } from "@js-temporal/polyfill";
import solarTermJson from "../../data/solar-terms.json";
import {
  BRANCHES,
  HIDDEN_STEMS,
  SEXAGENARY,
  STEM_META,
  STEMS,
} from "./constants";
import type {
  AnnualCycle,
  BaziInput,
  BaziResult,
  MajorLuckCycle,
  SolarTermInfo,
  SolarTermRecord,
} from "./types";

const solarTerms = (solarTermJson as SolarTermRecord[]).map((term) => ({
  ...term,
  epochMs: Date.parse(term.utc),
}));

const floorMod = (value: number, modulus: number) => ((value % modulus) + modulus) % modulus;

function ensureInput(input: BaziInput) {
  const year = Number(input.birthDate.slice(0, 4));
  if (year < 1901 || year > 2100) {
    throw new Error("目前僅支援 1901-01-01 至 2100-12-31 的出生日期。");
  }
  if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) {
    throw new Error("出生地點缺少有效經緯度。");
  }
  if (input.longitude < -180 || input.longitude > 180 || input.latitude < -90 || input.latitude > 90) {
    throw new Error("出生地點經緯度超出有效範圍。");
  }
}

function formatPlain(value: Temporal.PlainDateTime) {
  return value.toString({ smallestUnit: "second" });
}

function formatZoned(value: Temporal.ZonedDateTime) {
  return `${value.toPlainDateTime().toString({ smallestUnit: "second" })} ${value.offset}[${value.timeZoneId}]`;
}

function standardOffsetMinutes(timezone: string, year: number) {
  const offsets = Array.from({ length: 12 }, (_, monthIndex) => {
    const plain = Temporal.PlainDateTime.from({ year, month: monthIndex + 1, day: 15, hour: 12 });
    return plain.toZonedDateTime(timezone).offsetNanoseconds / 60_000_000_000;
  });
  return Math.min(...offsets);
}

function dayOfYear(date: Temporal.PlainDate) {
  return date.dayOfYear;
}

export function equationOfTimeMinutes(date: Temporal.PlainDate) {
  const b = (2 * Math.PI * (dayOfYear(date) - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

function gregorianJdn(date: Temporal.PlainDate) {
  const a = Math.floor((14 - date.month) / 12);
  const y = date.year + 4800 - a;
  const m = date.month + 12 * a - 3;
  return date.day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4)
    - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

function sexagenaryYear(year: number) {
  return SEXAGENARY[floorMod(year - 1984, 60)];
}

function dayPillarFor(date: Temporal.PlainDate) {
  return SEXAGENARY[floorMod(gregorianJdn(date) - 2460611, 60)];
}

function solarTermInfo(term: (typeof solarTerms)[number], timezone: string): SolarTermInfo {
  const local = Temporal.Instant.from(term.utc).toZonedDateTimeISO(timezone);
  return {
    name: term.name,
    type: term.type,
    utc: term.utc,
    localTime: formatZoned(local),
    monthIndex: term.monthIndex,
    monthBranch: term.monthBranch,
  };
}

function monthPillar(yearStem: string, monthIndex: number, monthBranch: string) {
  const yearStemIndex = STEMS.indexOf(yearStem as (typeof STEMS)[number]);
  const startStemByGroup = [2, 4, 6, 8, 0];
  const stemIndex = floorMod(startStemByGroup[yearStemIndex % 5] + monthIndex - 1, 10);
  return `${STEMS[stemIndex]}${monthBranch}`;
}

function hourPillar(dayStem: string, hour: number) {
  const branchIndex = floorMod(Math.floor((hour + 1) / 2), 12);
  const dayStemIndex = STEMS.indexOf(dayStem as (typeof STEMS)[number]);
  const startStem = (dayStemIndex % 5) * 2;
  return `${STEMS[(startStem + branchIndex) % 10]}${BRANCHES[branchIndex]}`;
}

const elementCycle = ["wood", "fire", "earth", "metal", "water"] as const;

export function tenGod(dayStem: string, otherStem: string) {
  if (dayStem === otherStem) return "比肩";
  const day = STEM_META[dayStem];
  const other = STEM_META[otherStem];
  const samePolarity = day.polarity === other.polarity;
  const dayIndex = elementCycle.indexOf(day.element);
  const otherIndex = elementCycle.indexOf(other.element);
  if (day.element === other.element) return samePolarity ? "比肩" : "劫財";
  if ((dayIndex + 1) % 5 === otherIndex) return samePolarity ? "食神" : "傷官";
  if ((dayIndex + 2) % 5 === otherIndex) return samePolarity ? "偏財" : "正財";
  if ((otherIndex + 1) % 5 === dayIndex) return samePolarity ? "偏印" : "正印";
  return samePolarity ? "七殺" : "正官";
}

function calculateLuckAge(intervalDays: number) {
  const decimalYears = intervalDays / 3;
  let years = Math.floor(decimalYears);
  const monthsFloat = (decimalYears - years) * 12;
  let months = Math.floor(monthsFloat);
  let days = Math.floor((monthsFloat - months) * 30 + 1e-8);
  if (days >= 30) {
    days -= 30;
    months += 1;
  }
  if (months >= 12) {
    months -= 12;
    years += 1;
  }
  return {
    years,
    months,
    days,
    decimalYears,
    display: `約${years}歲${months}個月${days}天`,
  };
}

function makeMajorLuckCycles(
  monthPillarValue: string,
  direction: "forward" | "reverse",
  luckStartDate: Temporal.PlainDateTime,
  luckStartAge: number,
  targetDate: Temporal.PlainDate,
) {
  const monthIndex = SEXAGENARY.indexOf(monthPillarValue);
  const step = direction === "forward" ? 1 : -1;
  return Array.from({ length: 10 }, (_, index): MajorLuckCycle => {
    const start = luckStartDate.add({ years: index * 10 });
    const end = luckStartDate.add({ years: (index + 1) * 10 }).subtract({ days: 1 });
    const startDate = start.toPlainDate();
    const endDate = end.toPlainDate();
    return {
      index: index + 1,
      pillar: SEXAGENARY[floorMod(monthIndex + step * (index + 1), 60)],
      startDate: startDate.toString(),
      endDate: endDate.toString(),
      startAge: luckStartAge + index * 10,
      endAge: luckStartAge + (index + 1) * 10,
      isCurrent: Temporal.PlainDate.compare(targetDate, startDate) >= 0
        && Temporal.PlainDate.compare(targetDate, endDate) <= 0,
    };
  });
}

function annualCycle(year: number, targetYear: number, timezone: string, majorLuck: MajorLuckCycle | null): AnnualCycle {
  const lichun = solarTerms.find((term) => term.year === year && term.name === "立春");
  if (!lichun) throw new Error(`缺少 ${year} 年立春節氣資料。`);
  return {
    year,
    pillar: sexagenaryYear(year),
    startAtLichun: solarTermInfo(lichun, timezone).localTime,
    majorLuckPillar: majorLuck?.pillar ?? null,
    isTarget: year === targetYear,
  };
}

function boundaryWarnings(
  input: BaziInput,
  birthEpochMs: number,
  solarTime: Temporal.PlainDateTime,
  previousTerm: (typeof solarTerms)[number],
  nextTerm: (typeof solarTerms)[number],
) {
  const warnings: string[] = [];
  if (Math.min(birthEpochMs - previousTerm.epochMs, nextTerm.epochMs - birthEpochMs) < 2 * 60 * 60 * 1000) {
    warnings.push("出生時刻距離節氣邊界不足 2 小時，年柱或月柱需要複核出生時間。");
  }
  const minuteOfDay = solarTime.hour * 60 + solarTime.minute + solarTime.second / 60;
  const hourBoundaries = Array.from({ length: 12 }, (_, index) => 60 + index * 120);
  const distance = Math.min(...hourBoundaries.map((boundary) => {
    const direct = Math.abs(minuteOfDay - boundary);
    return Math.min(direct, 1440 - direct);
  }));
  if (distance < 10) warnings.push("真太陽時距離時辰邊界不足 10 分鐘，時柱應以更精確出生時刻複核。");
  if (solarTime.hour === 23 || solarTime.hour === 0) {
    warnings.push("出生時刻位於子時日界敏感區；本版預設按 0 時換日，並提示 23 時換日的可能結果。");
  }
  if (input.coordinateSource === "city-center") {
    warnings.push(`本次採用${input.birthLocation}市中心座標；精確出生地址可能使真太陽時產生小幅差異。`);
  }
  return warnings;
}

export function calculateBazi(input: BaziInput): BaziResult {
  ensureInput(input);
  const normalizedTime = input.birthTime.length === 5 ? `${input.birthTime}:00` : input.birthTime;
  const birthPlain = Temporal.PlainDateTime.from(`${input.birthDate}T${normalizedTime}`);
  let birthZoned: Temporal.ZonedDateTime;
  try {
    birthZoned = birthPlain.toZonedDateTime(input.timezone, { disambiguation: "compatible" });
  } catch {
    throw new Error("出生時區無效，請重新選擇城市。");
  }
  const birthEpochMs = Number(birthZoned.epochMilliseconds);
  const actualOffset = birthZoned.offsetNanoseconds / 60_000_000_000;
  const standardOffset = standardOffsetMinutes(input.timezone, birthPlain.year);
  const dstMinutes = Math.max(0, actualOffset - standardOffset);
  const standardTime = birthPlain.subtract({ minutes: dstMinutes });
  const longitudeCorrection = 4 * (input.longitude - (standardOffset / 60) * 15);
  const equationOfTime = equationOfTimeMinutes(standardTime.toPlainDate());
  const trueSolarTime = standardTime.add({ seconds: Math.round((longitudeCorrection + equationOfTime) * 60) });
  const pillarTime = input.useTrueSolarTime ? trueSolarTime : birthPlain;

  const previousTerm = [...solarTerms].reverse().find((term) => term.epochMs <= birthEpochMs);
  const nextTerm = solarTerms.find((term) => term.epochMs > birthEpochMs);
  if (!previousTerm || !nextTerm) throw new Error("出生日期超出節氣資料範圍。");

  const lichun = solarTerms.find((term) => term.year === birthPlain.year && term.name === "立春");
  if (!lichun) throw new Error("缺少出生年份立春資料。");
  const baziYear = birthEpochMs < lichun.epochMs ? birthPlain.year - 1 : birthPlain.year;
  const yearPillar = sexagenaryYear(baziYear);

  const previousJie = [...solarTerms].reverse().find((term) => term.monthBoundary && term.epochMs <= birthEpochMs);
  const nextJie = solarTerms.find((term) => term.monthBoundary && term.epochMs > birthEpochMs);
  if (!previousJie?.monthIndex || !previousJie.monthBranch || !nextJie) {
    throw new Error("無法確定月柱或起運節氣。");
  }
  const monthPillarValue = monthPillar(yearPillar[0], previousJie.monthIndex, previousJie.monthBranch);
  const dayPillar = dayPillarFor(pillarTime.toPlainDate());
  const hourPillarValue = hourPillar(dayPillar[0], pillarTime.hour);

  const yearStemIndex = STEMS.indexOf(yearPillar[0] as (typeof STEMS)[number]);
  const isYangYear = yearStemIndex % 2 === 0;
  const direction = (isYangYear && input.gender === "male") || (!isYangYear && input.gender === "female")
    ? "forward"
    : "reverse";
  const luckBoundary = direction === "forward" ? nextJie : previousJie;
  const intervalDays = Math.abs(luckBoundary.epochMs - birthEpochMs) / 86_400_000;
  const luckStartAge = calculateLuckAge(intervalDays);
  const luckStartDateTime = birthPlain.add({
    years: luckStartAge.years,
    months: luckStartAge.months,
    days: luckStartAge.days,
  });
  const targetYear = input.targetYear ?? Temporal.Now.plainDateISO(input.timezone).year;
  const targetDate = Temporal.PlainDate.from({ year: targetYear, month: 7, day: 1 });
  const majorLuckCycles = makeMajorLuckCycles(
    monthPillarValue,
    direction,
    luckStartDateTime,
    luckStartAge.decimalYears,
    targetDate,
  );
  const currentMajorLuck = majorLuckCycles.find((cycle) => cycle.isCurrent) ?? null;
  const annualCycles = Array.from({ length: 7 }, (_, index) => targetYear - 4 + index)
    .map((year) => annualCycle(year, targetYear, input.timezone, currentMajorLuck));
  const currentAnnualCycle = annualCycles.find((cycle) => cycle.isTarget)!;

  const pillars = {
    year: yearPillar,
    month: monthPillarValue,
    day: dayPillar,
    hour: hourPillarValue,
  };
  const hiddenStems = Object.fromEntries(
    Object.entries(pillars).map(([key, pillar]) => [key, HIDDEN_STEMS[pillar[1]]]),
  ) as BaziResult["hiddenStems"];
  const dayMaster = dayPillar[0];
  const tenGods = {
    stems: {
      year: tenGod(dayMaster, yearPillar[0]),
      month: tenGod(dayMaster, monthPillarValue[0]),
      day: "日主",
      hour: tenGod(dayMaster, hourPillarValue[0]),
    },
    hidden: Object.fromEntries(
      Object.entries(hiddenStems).map(([key, stems]) => [
        key,
        stems.map((stem) => ({ stem, tenGod: tenGod(dayMaster, stem) })),
      ]),
    ) as BaziResult["tenGods"]["hidden"],
  };

  const warnings = boundaryWarnings(input, birthEpochMs, pillarTime, previousTerm, nextTerm);
  let alternativeDayPillar: string | undefined;
  if (pillarTime.hour === 23) {
    alternativeDayPillar = dayPillarFor(pillarTime.toPlainDate().add({ days: 1 }));
  }

  return {
    input,
    standardTime: formatPlain(standardTime),
    trueSolarTime: input.useTrueSolarTime ? formatPlain(trueSolarTime) : null,
    longitudeCorrection,
    equationOfTime,
    previousSolarTerm: solarTermInfo(previousTerm, input.timezone),
    nextSolarTerm: solarTermInfo(nextTerm, input.timezone),
    yearPillar,
    monthPillar: monthPillarValue,
    dayPillar,
    hourPillar: hourPillarValue,
    dayMaster,
    hiddenStems,
    tenGods,
    luckDirection: direction,
    luckStartAge,
    luckStartDate: luckStartDateTime.toPlainDate().toString(),
    majorLuckCycles,
    currentMajorLuck,
    annualCycles,
    currentAnnualCycle,
    boundaryWarnings: warnings,
    alternativeDayPillar,
    calculationStatus: "verified",
  };
}
