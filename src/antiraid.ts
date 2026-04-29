import { type GuildMember } from "discord.js";
import { getConfig } from "./db.js";

// guildId -> timestamps of joins
const joins = new Map<string, number[]>();

export async function onMemberJoin(member: GuildMember) {
  const cfg = await getConfig(member.guild.id);
  if (!cfg) return;

  // Raid mode (manual emergency mode): kick anyone whose account is younger than threshold
  if (cfg.raid_mode_enabled) {
    const minAge = (cfg.raid_mode_min_account_age_days ?? 7) * 86400000;
    const ageMs = Date.now() - member.user.createdTimestamp;
    if (ageMs < minAge && member.kickable) {
      await member.kick(`Raid mode: account quá mới`).catch(() => null);
      return;
    }
  }

  if (!cfg.antiraid_enabled) return;

  // Check account age
  const minAgeDays = cfg.antiraid_min_account_age_days ?? 0;
  if (minAgeDays > 0) {
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86400000;
    if (ageDays < minAgeDays) {
      await member.kick(`Anti-raid: account quá mới (${ageDays.toFixed(1)}d)`).catch(() => null);
      return;
    }
  }

  const windowMs = (cfg.antiraid_join_window_seconds ?? 10) * 1000;
  const threshold = cfg.antiraid_join_threshold ?? 10;
  const now = Date.now();
  const arr = (joins.get(member.guild.id) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  joins.set(member.guild.id, arr);

  if (arr.length < threshold) return;

  const action = cfg.antiraid_action ?? "kick";
  const reason = `Anti-raid: ${arr.length} joins / ${windowMs / 1000}s`;

  if (action === "kick" && member.kickable) {
    await member.kick(reason).catch(() => null);
  } else if (action === "ban" && member.bannable) {
    await member.ban({ reason }).catch(() => null);
  } else if (action === "lockdown") {
    await member.guild.setVerificationLevel(4, reason).catch(() => null);
  }

  // Notify mod log
  const logCh = cfg.mod_log_channel_id ? await member.guild.channels.fetch(cfg.mod_log_channel_id).catch(() => null) : null;
  if (logCh && "send" in logCh) {
    await (logCh as { send: (m: string) => Promise<unknown> }).send(
      `🚨 **Anti-Raid** kích hoạt: ${arr.length} người join trong ${windowMs / 1000}s → action=\`${action}\``,
    ).catch(() => null);
  }
}