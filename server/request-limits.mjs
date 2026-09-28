const memory = new Map();
export async function allowRequest(env, scope, identity, limit, seconds) {
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / seconds);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(scope + ":" + identity + ":" + window));
  const bucket = Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, "0")).join("");
  if (!env.DB) {
    for (const [key, value] of memory) if (value.expires <= now) memory.delete(key);
    const record = memory.get(bucket) || { count: 0, expires: (window + 1) * seconds };
    record.count++; memory.set(bucket, record); return record.count <= limit;
  }
  const result = await env.DB.batch([
    env.DB.prepare("DELETE FROM admin_rate_limits WHERE expires_at <= ?").bind(now),
    env.DB.prepare("INSERT INTO admin_rate_limits(bucket,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts").bind(bucket, (window + 1) * seconds),
  ]);
  return Number(result[1].results?.[0]?.attempts ?? Infinity) <= limit;
}
