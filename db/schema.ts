/**
 * Cloudflare D1 schema contract for 藏易閣 stage one.
 * Deployable SQL migrations live in drizzle/0001_stage_one.sql through
 * drizzle/0003_chart_book_flow.sql.
 */
export const stageOneTables = [
  "line_conversations",
  "orders",
  "redemption_codes",
  "report_sessions",
  "chart_records",
  "book_reports",
  "appointment_requests",
  "redemption_admins",
  "analytics_events",
  "admin_rate_limits",
] as const;
