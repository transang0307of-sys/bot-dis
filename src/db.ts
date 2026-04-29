import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
}

export const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export interface GuildConfig {
  guild_id: string;
  prefix: string | null;
  welcome_enabled: boolean | null;
  welcome_channel_id: string | null;
  welcome_message: string | null;
  welcome_image_url: string | null;
  welcome_dm_enabled: boolean | null;
  welcome_dm_message: string | null;
  goodbye_enabled: boolean | null;
  goodbye_channel_id: string | null;
  goodbye_message: string | null;
  automod_enabled: boolean | null;
  automod_anti_spam: boolean | null;
  automod_anti_invite: boolean | null;
  automod_anti_link: boolean | null;
  automod_banned_words: string[] | null;
  mod_log_channel_id: string | null;
  autorole_id: string | null;
  // Anti-nuke
  antinuke_enabled: boolean | null;
  antinuke_max_channel_delete: number | null;
  antinuke_max_role_delete: number | null;
  antinuke_max_ban: number | null;
  antinuke_max_kick: number | null;
  antinuke_punishment: string | null;
  // Anti-raid
  antiraid_enabled: boolean | null;
  antiraid_join_threshold: number | null;
  antiraid_join_window_seconds: number | null;
  antiraid_action: string | null;
  antiraid_min_account_age_days: number | null;
  // Leveling
  leveling_enabled: boolean | null;
  leveling_xp_per_message: number | null;
  leveling_announce_channel_id: string | null;
  // Economy
  economy_enabled: boolean | null;
  economy_currency_name: string | null;
  economy_daily_amount: number | null;
  // Mini-games
  minigames_enabled: boolean | null;
  // Confession + raid mode
  confession_channel_id: string | null;
  raid_mode_enabled: boolean | null;
  raid_mode_min_account_age_days: number | null;
}

// Simple in-memory cache (refreshed every 30s)
const cache = new Map<string, { cfg: GuildConfig | null; ts: number }>();
const TTL_MS = 30_000;

export async function getConfig(guildId: string): Promise<GuildConfig | null> {
  const hit = cache.get(guildId);
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.cfg;
  const { data } = await db.from("guild_configs").select("*").eq("guild_id", guildId).maybeSingle();
  cache.set(guildId, { cfg: (data as GuildConfig | null) ?? null, ts: Date.now() });
  return (data as GuildConfig | null) ?? null;
}

export function invalidateConfig(guildId: string) {
  cache.delete(guildId);
}

export async function logAction(params: {
  guild_id: string;
  action: string;
  target_user_id: string;
  target_username?: string;
  moderator_id: string;
  moderator_username?: string;
  reason?: string;
  duration_seconds?: number;
}) {
  await db.from("mod_logs").insert(params);
}

export async function addWarning(p: {
  guild_id: string;
  user_id: string;
  username?: string;
  moderator_id: string;
  reason: string;
}) {
  await db.from("warnings").insert(p);
}

export async function getCustomCommands(guildId: string) {
  const { data } = await db
    .from("custom_commands")
    .select("name, response, enabled")
    .eq("guild_id", guildId)
    .eq("enabled", true);
  return data ?? [];
}

/** Mark this guild as one the bot is in (so dashboard shows "Bot active"). */
export async function registerGuild(guildId: string, name: string, icon: string | null, memberCount: number) {
  await db.from("guilds").upsert(
    { guild_id: guildId, name, icon, member_count: memberCount, bot_added: true },
    { onConflict: "guild_id" }
  );
}

// === Trusted users (anti-nuke whitelist) ===
const trustedCache = new Map<string, { ids: Set<string>; ts: number }>();
export async function getTrustedUsers(guildId: string): Promise<Set<string>> {
  const hit = trustedCache.get(guildId);
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.ids;
  const { data } = await db.from("guild_trusted_users").select("user_id").eq("guild_id", guildId);
  const ids = new Set<string>((data ?? []).map((r: { user_id: string }) => r.user_id));
  trustedCache.set(guildId, { ids, ts: Date.now() });
  return ids;
}
export async function addTrustedUser(guildId: string, userId: string, addedBy: string) {
  await db.from("guild_trusted_users").upsert({ guild_id: guildId, user_id: userId, added_by: addedBy }, { onConflict: "guild_id,user_id" });
  trustedCache.delete(guildId);
}
export async function removeTrustedUser(guildId: string, userId: string) {
  await db.from("guild_trusted_users").delete().eq("guild_id", guildId).eq("user_id", userId);
  trustedCache.delete(guildId);
}

// === Anti-nuke event log ===
export async function logAntinukeEvent(p: {
  guild_id: string; user_id: string; username?: string;
  event_type: string; action_taken: string; reason: string;
}) {
  await db.from("antinuke_events").insert(p);
}

// === Leveling ===
export async function getLevel(guildId: string, userId: string) {
  const { data } = await db.from("user_levels").select("*").eq("guild_id", guildId).eq("user_id", userId).maybeSingle();
  return data as { xp: number; level: number; username: string | null } | null;
}

export async function addXp(guildId: string, userId: string, username: string, xp: number) {
  // Get current
  const cur = await getLevel(guildId, userId);
  const newXp = (cur?.xp ?? 0) + xp;
  // Level formula: level = floor(sqrt(xp / 100))
  const newLevel = Math.floor(Math.sqrt(newXp / 100));
  const oldLevel = cur?.level ?? 0;
  await db.from("user_levels").upsert({
    guild_id: guildId, user_id: userId, username, xp: newXp, level: newLevel,
    last_message_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }, { onConflict: "guild_id,user_id" });
  return { newLevel, oldLevel, leveledUp: newLevel > oldLevel, xp: newXp };
}

export async function getLeaderboard(guildId: string, limit = 10) {
  const { data } = await db.from("user_levels").select("user_id, username, xp, level")
    .eq("guild_id", guildId).order("xp", { ascending: false }).limit(limit);
  return data ?? [];
}

// === Economy ===
export interface Economy { balance: number; bank: number; last_daily_at: string | null; last_work_at: string | null }

export async function getEconomy(guildId: string, userId: string): Promise<Economy> {
  const { data } = await db.from("user_economy").select("balance, bank, last_daily_at, last_work_at")
    .eq("guild_id", guildId).eq("user_id", userId).maybeSingle();
  return (data as Economy) ?? { balance: 0, bank: 0, last_daily_at: null, last_work_at: null };
}

export async function updateEconomy(guildId: string, userId: string, patch: Partial<Economy>) {
  await db.from("user_economy").upsert({
    guild_id: guildId, user_id: userId, ...patch,
    updated_at: new Date().toISOString(),
  }, { onConflict: "guild_id,user_id" });
}

export async function getRichest(guildId: string, limit = 10) {
  const { data } = await db.from("user_economy").select("user_id, balance, bank")
    .eq("guild_id", guildId).order("balance", { ascending: false }).limit(limit);
  return data ?? [];
}

// === Warnings ===
export async function getWarnings(guildId: string, userId: string) {
  const { data } = await db.from("warnings").select("reason, created_at, moderator_id")
    .eq("guild_id", guildId).eq("user_id", userId).order("created_at", { ascending: false });
  return data ?? [];
}

// === Marriages ===
export async function getMarriage(guildId: string, userId: string) {
  const { data } = await db.from("marriages").select("*")
    .eq("guild_id", guildId).eq("active", true)
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`).maybeSingle();
  return data as { id: string; user1_id: string; user2_id: string; user1_name: string; user2_name: string; vow: string | null; married_at: string } | null;
}

export async function createMarriage(p: { guild_id: string; user1_id: string; user1_name: string; user2_id: string; user2_name: string; vow?: string }) {
  await db.from("marriages").insert(p);
}

export async function divorce(marriageId: string) {
  await db.from("marriages").update({ active: false }).eq("id", marriageId);
}

export async function listMarriages(guildId: string, limit = 20) {
  const { data } = await db.from("marriages").select("user1_name, user2_name, married_at")
    .eq("guild_id", guildId).eq("active", true).order("married_at", { ascending: false }).limit(limit);
  return data ?? [];
}

// === Confessions ===
export async function saveConfession(p: { guild_id: string; author_id: string; author_name: string; target_id?: string; target_name?: string; content: string; posted_message_id?: string }) {
  await db.from("confessions").insert({ ...p, posted: !!p.posted_message_id });
}

// === Casino history ===
export async function logTx(p: { guild_id: string; user_id: string; game: string; bet: number; choice?: string; result: string; payout: number }) {
  await db.from("tx_history").insert(p);
}

// === AFK ===
export async function setAfk(guildId: string, userId: string, reason: string) {
  await db.from("afk_status").upsert({ guild_id: guildId, user_id: userId, reason, set_at: new Date().toISOString() }, { onConflict: "guild_id,user_id" });
}
export async function getAfk(guildId: string, userId: string) {
  const { data } = await db.from("afk_status").select("reason, set_at").eq("guild_id", guildId).eq("user_id", userId).maybeSingle();
  return data as { reason: string; set_at: string } | null;
}
export async function clearAfk(guildId: string, userId: string) {
  await db.from("afk_status").delete().eq("guild_id", guildId).eq("user_id", userId);
}

// === Reminders ===
export async function addReminder(p: { guild_id: string; user_id: string; channel_id: string; message: string; remind_at: string }) {
  await db.from("reminders").insert(p);
}
export async function getDueReminders() {
  const { data } = await db.from("reminders").select("id, guild_id, user_id, channel_id, message")
    .eq("delivered", false).lte("remind_at", new Date().toISOString()).limit(20);
  return data ?? [];
}
export async function markReminderDelivered(id: string) {
  await db.from("reminders").update({ delivered: true }).eq("id", id);
}