export interface CityLocation {
  country: string;
  city: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export const CITY_LOCATIONS: CityLocation[] = [
  { country: "臺灣", city: "臺北市", latitude: 25.0375, longitude: 121.5637, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "新北市", latitude: 25.012, longitude: 121.4657, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "桃園市", latitude: 24.9937, longitude: 121.301, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "新竹市", latitude: 24.8138, longitude: 120.9675, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "臺中市", latitude: 24.1477, longitude: 120.6736, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "臺南市", latitude: 22.9999, longitude: 120.2056, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "高雄市", latitude: 22.6273, longitude: 120.3014, timezone: "Asia/Taipei" },
  { country: "臺灣", city: "花蓮市", latitude: 23.9911, longitude: 121.6112, timezone: "Asia/Taipei" },
  { country: "中國大陸", city: "北京市", latitude: 39.9042, longitude: 116.4074, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "上海市", latitude: 31.2304, longitude: 121.4737, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "廣州市", latitude: 23.1291, longitude: 113.2644, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "深圳市", latitude: 22.5431, longitude: 114.0579, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "杭州市", latitude: 30.2741, longitude: 120.1551, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "南京市", latitude: 32.0603, longitude: 118.7969, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "成都市", latitude: 30.5728, longitude: 104.0668, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "重慶市", latitude: 29.4316, longitude: 106.9123, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "武漢市", latitude: 30.5928, longitude: 114.3055, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "西安市", latitude: 34.3416, longitude: 108.9398, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "廈門市", latitude: 24.4798, longitude: 118.0894, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "福州市", latitude: 26.0745, longitude: 119.2965, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "長沙市", latitude: 28.2282, longitude: 112.9388, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "青島市", latitude: 36.0671, longitude: 120.3826, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "昆明市", latitude: 25.0389, longitude: 102.7183, timezone: "Asia/Shanghai" },
  { country: "中國大陸", city: "烏魯木齊市", latitude: 43.8256, longitude: 87.6168, timezone: "Asia/Shanghai" },
  { country: "香港", city: "香港", latitude: 22.3193, longitude: 114.1694, timezone: "Asia/Hong_Kong" },
  { country: "澳門", city: "澳門", latitude: 22.1987, longitude: 113.5439, timezone: "Asia/Macau" },
  { country: "新加坡", city: "新加坡", latitude: 1.3521, longitude: 103.8198, timezone: "Asia/Singapore" },
  { country: "馬來西亞", city: "吉隆坡", latitude: 3.139, longitude: 101.6869, timezone: "Asia/Kuala_Lumpur" },
  { country: "馬來西亞", city: "檳城", latitude: 5.4141, longitude: 100.3288, timezone: "Asia/Kuala_Lumpur" },
  { country: "日本", city: "東京", latitude: 35.6762, longitude: 139.6503, timezone: "Asia/Tokyo" },
  { country: "日本", city: "大阪", latitude: 34.6937, longitude: 135.5023, timezone: "Asia/Tokyo" },
  { country: "韓國", city: "首爾", latitude: 37.5665, longitude: 126.978, timezone: "Asia/Seoul" },
  { country: "美國", city: "洛杉磯", latitude: 34.0522, longitude: -118.2437, timezone: "America/Los_Angeles" },
  { country: "美國", city: "舊金山", latitude: 37.7749, longitude: -122.4194, timezone: "America/Los_Angeles" },
  { country: "美國", city: "紐約", latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" },
  { country: "加拿大", city: "溫哥華", latitude: 49.2827, longitude: -123.1207, timezone: "America/Vancouver" },
  { country: "加拿大", city: "多倫多", latitude: 43.6532, longitude: -79.3832, timezone: "America/Toronto" },
  { country: "英國", city: "倫敦", latitude: 51.5074, longitude: -0.1278, timezone: "Europe/London" },
  { country: "澳洲", city: "雪梨", latitude: -33.8688, longitude: 151.2093, timezone: "Australia/Sydney" },
  { country: "澳洲", city: "墨爾本", latitude: -37.8136, longitude: 144.9631, timezone: "Australia/Melbourne" },
  { country: "澳洲", city: "伯斯", latitude: -31.9523, longitude: 115.8613, timezone: "Australia/Perth" },
];

export const COUNTRIES = [...new Set(CITY_LOCATIONS.map((item) => item.country))];

export function citiesForCountry(country: string) {
  return CITY_LOCATIONS.filter((item) => item.country === country);
}
