import {
  type Guild, type GuildAuditLogsEntry, AuditLogEvent, type GuildMember,
} from "discord.js";
import { getConfig, getTrustedUsers, logAntinukeEvent } from "./db.js";

// userId:guildId:event_type -> timestamps
const events = new Map<string, number[]>();
const WINDOW_MS = 60_000;

function track(key: string): number {
  const now = Date.now();
  const arr = (events.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  events.set(key, arr);
  return arr.length;
}

async function fetchExecutor(guild: Guild, type: AuditLogEvent): Promise<{ id: string; tag: string } | null> {
  try {
    const logs = await guild.fetchAuditLogs({ limit: 1, type });
    const entry = logs.entries.first() as GuildAuditLogsEntry | undefined;
    if (!entry?.executor) return null;
    if (Date.now() - entry.createdTimestamp > 10_000) return null;
    return { id: entry.executor.id, tag: entry.executor.tag ?? entry.executor.username };
  } catch { return null; }
}

async function punish(guild: Guild, executorId: string, executorTag: string, eventType: string) {
  const cfg = await getConfig(guild.id);
  if (!cfg?.antinuke_enabled) return;
  if (executorId === guild.client.user!.id) return;
  if (executorId === guild.ownerId) return;
  const trusted = await getTrustedUsers(guild.id);
  if (trusted.has(executorId)) return;

  const member = await guild.members.fetch(executorId).catch(() => null);
  if (!member) return;

  const action = cfg.antinuke_punishment ?? "remove_roles";
  let taken = "none";
  try {
    if (action === "ban" && member.bannable) { await member.ban({ reason: `Anti-nuke: ${eventType}` }); taken = "ban"; }
    else if (action === "kick" && member.kickable) { await member.kick(`Anti-nuke: ${eventType}`); taken = "kick"; }
    else if (action === "remove_roles") {
      const removable = member.roles.cache.filter((r) => r.editable && r.id !== guild.id);
      await member.roles.remove(removable, `Anti-nuke: ${eventType}`);
      taken = "remove_roles";
    }
  } catch (e) { console.error("antinuke punish error", e); }

  await logAntinukeEvent({
    guild_id: guild.id, user_id: executorId, username: executorTag,
    event_type: eventType, action_taken: taken, reason: "Threshold exceeded",
  });

  // Notify mod log channel
  const ch = cfg.mod_log_channel_id ? await guild.channels.fetch(cfg.mod_log_channel_id).catch(() => null) : null;
  if (ch && "send" in ch) {
    await (ch as { send: (m: string) => Promise<unknown> }).send(
      `🛡️ **Anti-Nuke** đã chặn <@${executorId}> (${eventType}) → \`${taken}\``,
    ).catch(() => null);
  }
}

export async function onChannelDelete(guild: Guild) {
  const cfg = await getConfig(guild.id);
  if (!cfg?.antinuke_enabled) return;
  const ex = await fetchExecutor(guild, AuditLogEvent.ChannelDelete);
  if (!ex) return;
  const count = track(`${ex.id}:${guild.id}:ch_del`);
  if (count >= (cfg.antinuke_max_channel_delete ?? 3)) await punish(guild, ex.id, ex.tag, "channel_delete");
}

export async function onRoleDelete(guild: Guild) {
  const cfg = await getConfig(guild.id);
  if (!cfg?.antinuke_enabled) return;
  const ex = await fetchExecutor(guild, AuditLogEvent.RoleDelete);
  if (!ex) return;
  const count = track(`${ex.id}:${guild.id}:role_del`);
  if (count >= (cfg.antinuke_max_role_delete ?? 3)) await punish(guild, ex.id, ex.tag, "role_delete");
}

export async function onMemberBan(guild: Guild) {
  const cfg = await getConfig(guild.id);
  if (!cfg?.antinuke_enabled) return;
  const ex = await fetchExecutor(guild, AuditLogEvent.MemberBanAdd);
  if (!ex) return;
  const count = track(`${ex.id}:${guild.id}:ban`);
  if (count >= (cfg.antinuke_max_ban ?? 5)) await punish(guild, ex.id, ex.tag, "mass_ban");
}

export async function onMemberKick(member: GuildMember) {
  const cfg = await getConfig(member.guild.id);
  if (!cfg?.antinuke_enabled) return;
  const ex = await fetchExecutor(member.guild, AuditLogEvent.MemberKick);
  if (!ex) return;
  const count = track(`${ex.id}:${member.guild.id}:kick`);
  if (count >= (cfg.antinuke_max_kick ?? 5)) await punish(member.guild, ex.id, ex.tag, "mass_kick");
}