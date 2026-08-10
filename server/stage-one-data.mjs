const memoryConversations = new Map();

function nowIso() {
  return new Date().toISOString();
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function getLineConversationMode(env, lineUserId) {
  const userHash = await sha256(lineUserId);
  if (!env?.DB) return memoryConversations.get(userHash)?.mode || "bot";
  const row = await env.DB.prepare("SELECT mode FROM line_conversations WHERE line_user_hash = ? LIMIT 1")
    .bind(userHash)
    .first();
  return row?.mode === "human" ? "human" : "bot";
}

export async function setLineConversationMode(env, lineUserId, mode, reason = null) {
  if (!lineUserId || !["bot", "human"].includes(mode)) throw new Error("LINE 對話狀態不正確。");
  const userHash = await sha256(lineUserId);
  const record = { mode, reason, updatedAt: nowIso() };
  if (!env?.DB) {
    memoryConversations.set(userHash, record);
    return record;
  }
  await env.DB.prepare(
    "INSERT INTO line_conversations (line_user_hash, mode, reason, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(line_user_hash) DO UPDATE SET mode = excluded.mode, reason = excluded.reason, updated_at = excluded.updated_at",
  ).bind(userHash, mode, reason, record.updatedAt).run();
  return record;
}

export const __memoryDataForTests = {
  clear() { memoryConversations.clear(); },
};
