import { calculateBazi } from "../src/lib/bazi/engine";

export const FREE_REPORT_CASES = [
  ["F01", "1994-05-24", "08:35", "臺灣臺南市", 22.9999, 120.2056, "male"],
  ["F02", "1988-08-08", "16:20", "臺灣臺北市", 25.0375, 121.5637, "female"],
  ["F03", "1972-02-29", "05:50", "臺灣高雄市", 22.6273, 120.3014, "male"],
  ["F04", "2001-11-20", "21:15", "臺灣臺中市", 24.1477, 120.6736, "female"],
  ["F05", "2010-03-12", "12:05", "臺灣新北市", 25.012, 121.4657, "female"],
  ["F06", "2014-06-06", "14:10", "臺灣臺中市", 24.1477, 120.6736, "male"],
  ["F07", "2022-09-18", "03:40", "臺灣臺南市", 22.9999, 120.2056, "female"],
  ["F08", "1960-12-01", "19:30", "臺灣高雄市", 22.6273, 120.3014, "male"],
  ["F09", "1999-01-15", "09:45", "臺灣新竹市", 24.8138, 120.9675, "male"],
  ["F10", "1983-07-27", "23:10", "臺灣嘉義市", 23.4801, 120.4491, "female"],
] as const;

export function makeFreeReportChart(entry: typeof FREE_REPORT_CASES[number]) {
  return calculateBazi({
    birthDate: entry[1],
    birthTime: entry[2],
    birthLocation: entry[3],
    latitude: entry[4],
    longitude: entry[5],
    timezone: "Asia/Taipei",
    gender: entry[6],
    useTrueSolarTime: true,
    targetYear: 2026,
    coordinateSource: "city-center",
  });
}
