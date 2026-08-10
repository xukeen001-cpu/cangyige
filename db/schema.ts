/**
 * Cloudflare D1 schema contract for 藏易閣 stage one.
 * The deployable SQL migration lives in drizzle/0001_stage_one.sql.
 */
export const stageOneTables = [
  "line_conversations",
  "orders",
  "redemption_codes",
  "report_sessions",
  "appointment_requests",
] as const;

