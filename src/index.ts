import "dotenv/config";
import {
  Client,
  GatewayIntentBits,
  Events,
  Partials,
  PermissionsBitField,
  EmbedBuilder,
  type GuildMember,
  type Message,
  type TextChannel,
  ChannelType,
} from "discord.js";
import { getConfig, logAction, addWarning, getCustomCommands, registerGuild, invalidateConfig } from "./db.js";
import { addXp, getLevel, getLeaderboard, getEconomy, updateEconomy, getRichest, getWarnings, addTrustedUser, removeTrustedUser } from "./db.js";
import { getAfk, clearAfk, getDueReminders, markReminderDelivered } from "./db.js";
import { onChannelDelete, onRoleDelete, onMemberBan, onMemberKick } from "./antinuke.js";
import { onMemberJoin as antiraidJoin } from "./antiraid.js";
import { cmdCoinflip, cmdDice, cmd8ball, cmdRps, cmdGuess, cmdTrivia } from "./games.js";
import { cmdTaiXiu, cmdBauCua, cmdSlot, cmdBlackjack, cmdRob, cmdDeposit, cmdWithdraw } from "./casino.js";
import { cmdMarry, cmdAccept, cmdReject, cmdDivorce, cmdMarriage, cmdMarriages, cmdConfess, cmdAfk, cmdRemind, cmdPoll } from "./social.js";
import { ensureSupportJoined } from "./support-gate.js";
import {
  cmdSoftban, cmdUnban, cmdBanlist, cmdMassban, cmdNickname, cmdResetnick,
  cmdPurgeUser, cmdPurgeBots, cmdPurgeLinks, cmdWarnRemove, cmdNote,
  cmdRoleAdd, cmdRoleRemove, cmdRoleAll, cmdRoleBots, cmdRoleInfo,
  cmdRoleCreate, cmdRoleDelete, cmdRoleColor, cmdRoleRename, cmdRoles,
  cmdChannelCreate, cmdChannelDelete, cmdChannelRename, cmdChannelTopic,
  cmdChannelHide, cmdChannelShow, cmdChannelClone, cmdChannelNuke,
} from "./mod-extra.js";
import {
  cmdSupport, cmdBotinfo, cmdMembercount, cmdRoleCount, cmdChannelCount,
  cmdEmojis, cmdStickers, cmdServericon, cmdServerbanner, cmdUserbanner,
  cmdRoleMembers, cmdFirstmessage, cmdSnowflake, cmdShard, cmdUptime, cmdInviteBot,
} from "./info-extra.js";
import {
  cmdSay, cmdEmbed, cmdReverse, cmdMock, cmdClap, cmdAscii, cmdEmojify,
  cmdRoll, cmdChoose, cmdCompliment, cmdRoast, cmdQuote, cmdShip, cmdGay,
  cmdIq, cmdPp, cmdHack, cmdF, cmdHug, cmdSlap, cmdKiss, cmdPat, cmdBonk,
  cmdCat, cmdDog, cmdMeme,
} from "./fun-extra.js";
import * as X from "./extra-commands.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
if (!TOKEN) throw new Error("DISCORD_BOT_TOKEN missing in .env");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.GuildMember, Partials.Message, Partials.Channel],
});

// === Spam tracker ===
const spamMap = new Map<string, number[]>(); // userId -> timestamps
const SPAM_WINDOW = 5_000;
const SPAM_THRESHOLD = 5;

// === Ready ===
client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Logged in as ${c.user.tag}`);
  // Register every guild we're in so the dashboard knows the bot is present
  for (const [, g] of c.guilds.cache) {
    await registerGuild(g.id, g.name, g.icon, g.memberCount);
  }
  // Reminder loop — checks every 30s
  setInterval(async () => {
    try {
      const due = await getDueReminders();
      for (const r of due) {
        const ch = await c.channels.fetch(r.channel_id).catch(() => null);
        if (ch && "send" in ch) {
          await (ch as TextChannel).send(`⏰ <@${r.user_id}> Nhắc nhở: ${r.message}`).catch(() => null);
        }
        await markReminderDelivered(r.id);
      }
    } catch (e) { console.error("reminder loop", e); }
  }, 30_000);
});

client.on(Events.GuildCreate, async (g) => {
  await registerGuild(g.id, g.name, g.icon, g.memberCount);
});

// === Anti-nuke hooks ===
client.on(Events.ChannelDelete, async (ch) => { if ("guild" in ch && ch.guild) await onChannelDelete(ch.guild); });
client.on(Events.GuildRoleDelete, async (r) => { await onRoleDelete(r.guild); });
client.on(Events.GuildBanAdd, async (b) => { await onMemberBan(b.guild); });
client.on(Events.GuildMemberRemove, async (m) => { if (m.partial) return; await onMemberKick(m as GuildMember); });

// === Welcome / Auto-role ===
client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
  // Anti-raid first (may kick/ban before welcome runs)
  await antiraidJoin(member);
  const cfg = await getConfig(member.guild.id);
  if (!cfg) return;
  if (cfg.welcome_enabled && cfg.welcome_channel_id && cfg.welcome_message) {
    const ch = await member.guild.channels.fetch(cfg.welcome_channel_id).catch(() => null);
    if (ch && ch.type === ChannelType.GuildText) {
      const text = cfg.welcome_message
        .replace(/{user}/g, `<@${member.id}>`)
        .replace(/{server}/g, member.guild.name)
        .replace(/{memberCount}/g, String(member.guild.memberCount));
      await (ch as TextChannel).send(text).catch(() => null);
    }
  }
  if (cfg.welcome_dm_enabled && cfg.welcome_dm_message) {
    const dm = cfg.welcome_dm_message
      .replace(/{user}/g, member.user.username)
      .replace(/{server}/g, member.guild.name);
    await member.send(dm).catch(() => null);
  }
  if (cfg.autorole_id) {
    await member.roles.add(cfg.autorole_id).catch(() => null);
  }
});

// === Goodbye ===
client.on(Events.GuildMemberRemove, async (member) => {
  const cfg = await getConfig(member.guild.id);
  if (!cfg?.goodbye_enabled || !cfg.goodbye_channel_id || !cfg.goodbye_message) return;
  const ch = await member.guild.channels.fetch(cfg.goodbye_channel_id).catch(() => null);
  if (ch && ch.type === ChannelType.GuildText) {
    const text = cfg.goodbye_message
      .replace(/{user}/g, member.user?.username ?? "user")
      .replace(/{server}/g, member.guild.name);
    await (ch as TextChannel).send(text).catch(() => null);
  }
});

// === Auto-mod + custom commands (text) ===
client.on(Events.MessageCreate, async (msg: Message) => {
  if (msg.author.bot || !msg.guild) return;
  const cfg = await getConfig(msg.guild.id);

  // AFK: clear own; mention warning
  const ownAfk = await getAfk(msg.guild.id, msg.author.id);
  if (ownAfk) {
    await clearAfk(msg.guild.id, msg.author.id);
    await msg.reply(`👋 Welcome back! Đã xoá AFK.`).catch(() => null);
  }
  if (msg.mentions.users.size > 0) {
    for (const [, u] of msg.mentions.users) {
      if (u.bot || u.id === msg.author.id) continue;
      const a = await getAfk(msg.guild.id, u.id);
      if (a) {
        await msg.reply(`💤 **${u.username}** đang AFK: *${a.reason}*`).catch(() => null);
        break;
      }
    }
  }

  // Leveling (15s cooldown per user)
  if (cfg?.leveling_enabled) {
    const lvlKey = `lvl:${msg.guild.id}:${msg.author.id}`;
    const last = lvlCooldown.get(lvlKey) ?? 0;
    if (Date.now() - last > 15_000) {
      lvlCooldown.set(lvlKey, Date.now());
      const xpAmt = cfg.leveling_xp_per_message ?? 15;
      const r = await addXp(msg.guild.id, msg.author.id, msg.author.username, xpAmt);
      if (r.leveledUp) {
        const annId = cfg.leveling_announce_channel_id || msg.channelId;
        const ch = await msg.guild.channels.fetch(annId).catch(() => null);
        if (ch && ch.type === ChannelType.GuildText) {
          await (ch as TextChannel).send(`🎉 <@${msg.author.id}> đã lên **Level ${r.newLevel}**!`).catch(() => null);
        }
      }
    }
  }

  // Auto-mod
  if (cfg?.automod_enabled) {
    const content = msg.content.toLowerCase();

    if (cfg.automod_anti_invite && /(discord\.gg\/|discord\.com\/invite\/)/i.test(msg.content)) {
      await msg.delete().catch(() => null);
      await msg.channel.send(`⚠️ <@${msg.author.id}> Discord invites are not allowed.`).catch(() => null);
      return;
    }
    if (cfg.automod_anti_link && /https?:\/\//i.test(msg.content)) {
      await msg.delete().catch(() => null);
      await msg.channel.send(`⚠️ <@${msg.author.id}> Links are not allowed here.`).catch(() => null);
      return;
    }
    if (cfg.automod_banned_words?.length) {
      const banned = cfg.automod_banned_words.find((w) => content.includes(w));
      if (banned) {
        await msg.delete().catch(() => null);
        await msg.channel.send(`⚠️ <@${msg.author.id}> watch your language.`).catch(() => null);
        return;
      }
    }
    if (cfg.automod_anti_spam) {
      const key = `${msg.guild.id}:${msg.author.id}`;
      const now = Date.now();
      const arr = (spamMap.get(key) ?? []).filter((t) => now - t < SPAM_WINDOW);
      arr.push(now);
      spamMap.set(key, arr);
      if (arr.length >= SPAM_THRESHOLD) {
        const member = msg.member;
        if (member?.moderatable) {
          await member.timeout(60_000, "Spam (auto-mod)").catch(() => null);
          await logAction({
            guild_id: msg.guild.id,
            action: "mute",
            target_user_id: msg.author.id,
            target_username: msg.author.username,
            moderator_id: client.user!.id,
            moderator_username: "Auto-mod",
            reason: "Spam detected",
            duration_seconds: 60,
          });
        }
        spamMap.delete(key);
        return;
      }
    }
  }

  // Custom text commands (prefix-based)
  const prefix = cfg?.prefix ?? "!";
  if (msg.content.startsWith(prefix)) {
    const name = msg.content.slice(prefix.length).split(/\s+/)[0]?.toLowerCase();
    if (!name) return;
    const cmds = await getCustomCommands(msg.guild.id);
    const found = cmds.find((c) => c.name === name);
    if (found) {
      await msg.channel.send(found.response).catch(() => null);
    }
  }
});

const lvlCooldown = new Map<string, number>();

// === Slash commands ===
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || !interaction.guild) return;
  const { commandName } = interaction;

  try {
    // Gate: owner phải join server hỗ trợ
    const allowed = await ensureSupportJoined(client, interaction);
    if (!allowed) return;

    if (commandName === "ping") {
      await interaction.reply(`🏓 Pong! ${client.ws.ping}ms`);
    } else if (commandName === "invite") {
      await interaction.reply({ content: `https://discord.com/oauth2/authorize?client_id=${client.user!.id}&permissions=8&scope=bot%20applications.commands`, ephemeral: true });
    } else if (commandName === "userinfo") {
      const u = interaction.options.getUser("user") ?? interaction.user;
      const m = await interaction.guild.members.fetch(u.id).catch(() => null);
      const e = new EmbedBuilder().setTitle(u.tag).setColor(0x5865f2).setThumbnail(u.displayAvatarURL())
        .addFields(
          { name: "ID", value: u.id, inline: true },
          { name: "Created", value: u.createdAt.toDateString(), inline: true },
          { name: "Joined", value: m?.joinedAt?.toDateString() ?? "—", inline: true },
        );
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "avatar") {
      const u = interaction.options.getUser("user") ?? interaction.user;
      const e = new EmbedBuilder().setTitle(u.username).setColor(0x5865f2).setImage(u.displayAvatarURL({ size: 512 }));
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "warnings") {
      const u = interaction.options.getUser("user", true);
      const list = await getWarnings(interaction.guild.id, u.id);
      if (!list.length) return interaction.reply(`✅ ${u.username} không có cảnh cáo nào.`);
      const e = new EmbedBuilder().setTitle(`⚠️ Warnings — ${u.username}`).setColor(0xffaa00)
        .setDescription(list.slice(0, 10).map((w, i) => `**${i + 1}.** ${w.reason} — *${new Date(w.created_at).toLocaleDateString()}*`).join("\n"));
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "lockdown") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const ch = interaction.channel as TextChannel;
      await ch.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false });
      await interaction.reply("🔒 Channel locked.");
    } else if (commandName === "unlock") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const ch = interaction.channel as TextChannel;
      await ch.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null });
      await interaction.reply("🔓 Channel unlocked.");
    } else if (commandName === "slowmode") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const sec = interaction.options.getInteger("seconds", true);
      await (interaction.channel as TextChannel).setRateLimitPerUser(sec);
      await interaction.reply(`⏱️ Slowmode: ${sec}s`);
    } else if (commandName === "trust" || commandName === "untrust") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) return interaction.reply({ content: "❌ Cần quyền Administrator.", ephemeral: true });
      const u = interaction.options.getUser("user", true);
      if (commandName === "trust") { await addTrustedUser(interaction.guild.id, u.id, interaction.user.id); await interaction.reply(`🛡️ Đã thêm ${u.username} vào whitelist.`); }
      else { await removeTrustedUser(interaction.guild.id, u.id); await interaction.reply(`🗑️ Đã xoá ${u.username} khỏi whitelist.`); }
    } else if (commandName === "rank") {
      const u = interaction.options.getUser("user") ?? interaction.user;
      const lvl = await getLevel(interaction.guild.id, u.id);
      if (!lvl) return interaction.reply(`${u.username} chưa có XP.`);
      const e = new EmbedBuilder().setTitle(`📊 ${u.username}`).setColor(0x5865f2)
        .addFields({ name: "Level", value: String(lvl.level), inline: true }, { name: "XP", value: lvl.xp.toLocaleString(), inline: true });
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "leaderboard") {
      const top = await getLeaderboard(interaction.guild.id, 10);
      if (!top.length) return interaction.reply("Chưa có dữ liệu leveling.");
      const e = new EmbedBuilder().setTitle("🏆 Leaderboard").setColor(0x5865f2)
        .setDescription(top.map((r, i) => `**${i + 1}.** ${r.username ?? r.user_id} — Lv.${r.level} (${r.xp.toLocaleString()} XP)`).join("\n"));
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "balance") {
      const u = interaction.options.getUser("user") ?? interaction.user;
      const eco = await getEconomy(interaction.guild.id, u.id);
      const cur = (await getConfig(interaction.guild.id))?.economy_currency_name ?? "coins";
      await interaction.reply(`💰 **${u.username}**: ${eco.balance} ${cur} (bank: ${eco.bank})`);
    } else if (commandName === "daily") {
      const cfg = await getConfig(interaction.guild.id);
      if (!cfg?.economy_enabled) return interaction.reply({ content: "Economy chưa được bật.", ephemeral: true });
      const eco = await getEconomy(interaction.guild.id, interaction.user.id);
      if (eco.last_daily_at && Date.now() - new Date(eco.last_daily_at).getTime() < 86400000)
        return interaction.reply({ content: "⏳ Bạn đã nhận daily hôm nay rồi.", ephemeral: true });
      const amt = cfg.economy_daily_amount ?? 100;
      await updateEconomy(interaction.guild.id, interaction.user.id, { balance: eco.balance + amt, last_daily_at: new Date().toISOString() });
      await interaction.reply(`🎁 Bạn nhận được **${amt}** ${cfg.economy_currency_name ?? "coins"}!`);
    } else if (commandName === "work") {
      const cfg = await getConfig(interaction.guild.id);
      if (!cfg?.economy_enabled) return interaction.reply({ content: "Economy chưa được bật.", ephemeral: true });
      const eco = await getEconomy(interaction.guild.id, interaction.user.id);
      if (eco.last_work_at && Date.now() - new Date(eco.last_work_at).getTime() < 3600000)
        return interaction.reply({ content: "⏳ Đợi 1 giờ giữa các lần work.", ephemeral: true });
      const amt = 20 + Math.floor(Math.random() * 80);
      await updateEconomy(interaction.guild.id, interaction.user.id, { balance: eco.balance + amt, last_work_at: new Date().toISOString() });
      await interaction.reply(`💼 Bạn làm việc và kiếm được **${amt}** ${cfg.economy_currency_name ?? "coins"}!`);
    } else if (commandName === "pay") {
      const target = interaction.options.getUser("user", true);
      const amt = interaction.options.getInteger("amount", true);
      if (target.id === interaction.user.id) return interaction.reply({ content: "Không thể chuyển cho chính mình.", ephemeral: true });
      const me = await getEconomy(interaction.guild.id, interaction.user.id);
      if (me.balance < amt) return interaction.reply({ content: "Không đủ tiền.", ephemeral: true });
      const them = await getEconomy(interaction.guild.id, target.id);
      await updateEconomy(interaction.guild.id, interaction.user.id, { balance: me.balance - amt });
      await updateEconomy(interaction.guild.id, target.id, { balance: them.balance + amt });
      await interaction.reply(`💸 Đã chuyển **${amt}** cho ${target.username}.`);
    } else if (commandName === "rich") {
      const top = await getRichest(interaction.guild.id, 10);
      if (!top.length) return interaction.reply("Chưa có ai có tiền.");
      const e = new EmbedBuilder().setTitle("💎 Top Richest").setColor(0xffd700)
        .setDescription(top.map((r, i) => `**${i + 1}.** <@${r.user_id}> — ${r.balance.toLocaleString()}`).join("\n"));
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "coinflip") { await cmdCoinflip(interaction);
    } else if (commandName === "dice") { await cmdDice(interaction);
    } else if (commandName === "8ball") { await cmd8ball(interaction);
    } else if (commandName === "rps") { await cmdRps(interaction);
    } else if (commandName === "guess") { await cmdGuess(interaction);
    } else if (commandName === "trivia") { await cmdTrivia(interaction);
    } else if (commandName === "help") {
      const e = new EmbedBuilder()
        .setTitle("AECRBRAVES Bot")
        .setColor(0x5865f2)
        .setDescription("All-in-one moderation, anti-nuke, leveling, economy & games bot.")
        .addFields(
          { name: "🛡️ Moderation", value: "/ban /kick /mute /unmute /warn /warnings /clear /lockdown /unlock /slowmode" },
          { name: "🔒 Security", value: "/trust /untrust (anti-nuke whitelist)" },
          { name: "🏆 Leveling", value: "/rank /leaderboard" },
          { name: "💰 Economy", value: "/balance /daily /work /pay /rich" },
          { name: "🎮 Games", value: "/coinflip /dice /8ball /rps /guess /trivia" },
          { name: "ℹ️ Info", value: "/ping /serverinfo /userinfo /avatar /invite" },
          { name: "Dashboard", value: "Cấu hình tại dashboard web." }
        );
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "serverinfo") {
      const g = interaction.guild;
      const e = new EmbedBuilder()
        .setTitle(g.name)
        .setColor(0x5865f2)
        .setThumbnail(g.iconURL())
        .addFields(
          { name: "Members", value: String(g.memberCount), inline: true },
          { name: "Channels", value: String(g.channels.cache.size), inline: true },
          { name: "Created", value: g.createdAt.toDateString(), inline: true }
        );
      await interaction.reply({ embeds: [e] });
    } else if (commandName === "ban") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers))
        return interaction.reply({ content: "❌ You lack Ban Members permission.", ephemeral: true });
      const target = interaction.options.getUser("user", true);
      const reason = interaction.options.getString("reason") ?? "No reason";
      await interaction.guild.members.ban(target.id, { reason }).catch(() => null);
      await logAction({
        guild_id: interaction.guild.id,
        action: "ban",
        target_user_id: target.id,
        target_username: target.username,
        moderator_id: interaction.user.id,
        moderator_username: interaction.user.username,
        reason,
      });
      await sendModLog(interaction.guild.id, "🔨 Ban", target.username, interaction.user.username, reason);
      await interaction.reply(`🔨 Banned ${target.username}.`);
    } else if (commandName === "kick") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.KickMembers))
        return interaction.reply({ content: "❌ You lack Kick Members permission.", ephemeral: true });
      const target = interaction.options.getUser("user", true);
      const reason = interaction.options.getString("reason") ?? "No reason";
      const member = await interaction.guild.members.fetch(target.id).catch(() => null);
      await member?.kick(reason);
      await logAction({
        guild_id: interaction.guild.id,
        action: "kick",
        target_user_id: target.id,
        target_username: target.username,
        moderator_id: interaction.user.id,
        moderator_username: interaction.user.username,
        reason,
      });
      await sendModLog(interaction.guild.id, "👢 Kick", target.username, interaction.user.username, reason);
      await interaction.reply(`👢 Kicked ${target.username}.`);
    } else if (commandName === "mute") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers))
        return interaction.reply({ content: "❌ You lack Timeout Members permission.", ephemeral: true });
      const target = interaction.options.getUser("user", true);
      const minutes = interaction.options.getInteger("minutes") ?? 10;
      const reason = interaction.options.getString("reason") ?? "No reason";
      const member = await interaction.guild.members.fetch(target.id).catch(() => null);
      await member?.timeout(minutes * 60_000, reason);
      await logAction({
        guild_id: interaction.guild.id,
        action: "mute",
        target_user_id: target.id,
        target_username: target.username,
        moderator_id: interaction.user.id,
        moderator_username: interaction.user.username,
        reason,
        duration_seconds: minutes * 60,
      });
      await sendModLog(interaction.guild.id, `🔇 Mute (${minutes}m)`, target.username, interaction.user.username, reason);
      await interaction.reply(`🔇 Muted ${target.username} for ${minutes}m.`);
    } else if (commandName === "unmute") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers))
        return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const target = interaction.options.getUser("user", true);
      const member = await interaction.guild.members.fetch(target.id).catch(() => null);
      await member?.timeout(null);
      await interaction.reply(`🔊 Unmuted ${target.username}.`);
    } else if (commandName === "warn") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers))
        return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const target = interaction.options.getUser("user", true);
      const reason = interaction.options.getString("reason", true);
      await addWarning({
        guild_id: interaction.guild.id,
        user_id: target.id,
        username: target.username,
        moderator_id: interaction.user.id,
        reason,
      });
      await logAction({
        guild_id: interaction.guild.id,
        action: "warn",
        target_user_id: target.id,
        target_username: target.username,
        moderator_id: interaction.user.id,
        moderator_username: interaction.user.username,
        reason,
      });
      await sendModLog(interaction.guild.id, "⚠️ Warn", target.username, interaction.user.username, reason);
      await interaction.reply(`⚠️ Warned ${target.username}.`);
    } else if (commandName === "clear") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages))
        return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      const amount = interaction.options.getInteger("amount", true);
      const ch = interaction.channel as TextChannel;
      const deleted = await ch.bulkDelete(Math.min(Math.max(amount, 1), 100), true);
      await interaction.reply({ content: `🧹 Deleted ${deleted.size} messages.`, ephemeral: true });
      await logAction({
        guild_id: interaction.guild.id,
        action: "clear",
        target_user_id: ch.id,
        target_username: `#${ch.name}`,
        moderator_id: interaction.user.id,
        moderator_username: interaction.user.username,
        reason: `${deleted.size} messages`,
      });
    } else if (commandName === "reload") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild))
        return interaction.reply({ content: "❌ Permission denied.", ephemeral: true });
      invalidateConfig(interaction.guild.id);
      await interaction.reply({ content: "♻️ Config cache cleared.", ephemeral: true });
    } else if (commandName === "tx") { await cmdTaiXiu(interaction);
    } else if (commandName === "baucua") { await cmdBauCua(interaction);
    } else if (commandName === "slot") { await cmdSlot(interaction);
    } else if (commandName === "blackjack") { await cmdBlackjack(interaction);
    } else if (commandName === "rob") { await cmdRob(interaction);
    } else if (commandName === "deposit") { await cmdDeposit(interaction);
    } else if (commandName === "withdraw") { await cmdWithdraw(interaction);
    } else if (commandName === "marry") { await cmdMarry(interaction);
    } else if (commandName === "accept") { await cmdAccept(interaction);
    } else if (commandName === "reject") { await cmdReject(interaction);
    } else if (commandName === "divorce") { await cmdDivorce(interaction);
    } else if (commandName === "marriage") { await cmdMarriage(interaction);
    } else if (commandName === "marriages") { await cmdMarriages(interaction);
    } else if (commandName === "confess") { await cmdConfess(interaction);
    } else if (commandName === "afk") { await cmdAfk(interaction);
    } else if (commandName === "remind") { await cmdRemind(interaction);
    } else if (commandName === "poll") { await cmdPoll(interaction);
    } else if (commandName === "raidmode") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator))
        return interaction.reply({ content: "❌ Cần Administrator.", ephemeral: true });
      const state = interaction.options.getString("state", true);
      const { db } = await import("./db.js");
      await db.from("guild_configs").upsert({ guild_id: interaction.guild.id, raid_mode_enabled: state === "on" }, { onConflict: "guild_id" });
      invalidateConfig(interaction.guild.id);
      await interaction.reply(`🛡️ Raid mode: **${state.toUpperCase()}**`);
    } else if (commandName === "lockall" || commandName === "unlockall") {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator))
        return interaction.reply({ content: "❌ Cần Administrator.", ephemeral: true });
      const lock = commandName === "lockall";
      await interaction.deferReply();
      let count = 0;
      for (const [, ch] of interaction.guild.channels.cache.filter((c) => c.type === ChannelType.GuildText)) {
        await (ch as TextChannel).permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: lock ? false : null }).catch(() => null);
        count++;
      }
      await interaction.editReply(`${lock ? "🔒 Locked" : "🔓 Unlocked"} **${count}** kênh.`);
    }
    // === Mod extra ===
    else if (commandName === "softban") { await cmdSoftban(interaction); }
    else if (commandName === "unban") { await cmdUnban(interaction); }
    else if (commandName === "banlist") { await cmdBanlist(interaction); }
    else if (commandName === "massban") { await cmdMassban(interaction); }
    else if (commandName === "nickname") { await cmdNickname(interaction); }
    else if (commandName === "resetnick") { await cmdResetnick(interaction); }
    else if (commandName === "purgeuser") { await cmdPurgeUser(interaction); }
    else if (commandName === "purgebots") { await cmdPurgeBots(interaction); }
    else if (commandName === "purgelinks") { await cmdPurgeLinks(interaction); }
    else if (commandName === "warnremove") { await cmdWarnRemove(interaction); }
    else if (commandName === "note") { await cmdNote(interaction); }
    // === Roles ===
    else if (commandName === "roleadd") { await cmdRoleAdd(interaction); }
    else if (commandName === "roleremove") { await cmdRoleRemove(interaction); }
    else if (commandName === "roleall") { await cmdRoleAll(interaction); }
    else if (commandName === "rolebots") { await cmdRoleBots(interaction); }
    else if (commandName === "roleinfo") { await cmdRoleInfo(interaction); }
    else if (commandName === "rolecreate") { await cmdRoleCreate(interaction); }
    else if (commandName === "roledelete") { await cmdRoleDelete(interaction); }
    else if (commandName === "rolecolor") { await cmdRoleColor(interaction); }
    else if (commandName === "rolerename") { await cmdRoleRename(interaction); }
    else if (commandName === "roles") { await cmdRoles(interaction); }
    else if (commandName === "rolemembers") { await cmdRoleMembers(interaction); }
    // === Channels ===
    else if (commandName === "channelcreate") { await cmdChannelCreate(interaction); }
    else if (commandName === "channeldelete") { await cmdChannelDelete(interaction); }
    else if (commandName === "channelrename") { await cmdChannelRename(interaction); }
    else if (commandName === "channeltopic") { await cmdChannelTopic(interaction); }
    else if (commandName === "channelhide") { await cmdChannelHide(interaction); }
    else if (commandName === "channelshow") { await cmdChannelShow(interaction); }
    else if (commandName === "channelclone") { await cmdChannelClone(interaction); }
    else if (commandName === "nuke") { await cmdChannelNuke(interaction); }
    // === Info ===
    else if (commandName === "support") { await cmdSupport(interaction); }
    else if (commandName === "botinfo") { await cmdBotinfo(interaction); }
    else if (commandName === "membercount") { await cmdMembercount(interaction); }
    else if (commandName === "rolecount") { await cmdRoleCount(interaction); }
    else if (commandName === "channelcount") { await cmdChannelCount(interaction); }
    else if (commandName === "emojis") { await cmdEmojis(interaction); }
    else if (commandName === "stickers") { await cmdStickers(interaction); }
    else if (commandName === "servericon") { await cmdServericon(interaction); }
    else if (commandName === "serverbanner") { await cmdServerbanner(interaction); }
    else if (commandName === "userbanner") { await cmdUserbanner(interaction); }
    else if (commandName === "firstmessage") { await cmdFirstmessage(interaction); }
    else if (commandName === "snowflake") { await cmdSnowflake(interaction); }
    else if (commandName === "shard") { await cmdShard(interaction); }
    else if (commandName === "uptime") { await cmdUptime(interaction); }
    else if (commandName === "invitebot") { await cmdInviteBot(interaction); }
    // === Fun ===
    else if (commandName === "say") { await cmdSay(interaction); }
    else if (commandName === "embed") { await cmdEmbed(interaction); }
    else if (commandName === "reverse") { await cmdReverse(interaction); }
    else if (commandName === "mock") { await cmdMock(interaction); }
    else if (commandName === "clap") { await cmdClap(interaction); }
    else if (commandName === "ascii") { await cmdAscii(interaction); }
    else if (commandName === "emojify") { await cmdEmojify(interaction); }
    else if (commandName === "roll") { await cmdRoll(interaction); }
    else if (commandName === "choose") { await cmdChoose(interaction); }
    else if (commandName === "compliment") { await cmdCompliment(interaction); }
    else if (commandName === "roast") { await cmdRoast(interaction); }
    else if (commandName === "quote") { await cmdQuote(interaction); }
    else if (commandName === "ship") { await cmdShip(interaction); }
    else if (commandName === "gay") { await cmdGay(interaction); }
    else if (commandName === "iq") { await cmdIq(interaction); }
    else if (commandName === "pp") { await cmdPp(interaction); }
    else if (commandName === "hack") { await cmdHack(interaction); }
    else if (commandName === "f") { await cmdF(interaction); }
    else if (commandName === "hug") { await cmdHug(interaction); }
    else if (commandName === "slap") { await cmdSlap(interaction); }
    else if (commandName === "kiss") { await cmdKiss(interaction); }
    else if (commandName === "pat") { await cmdPat(interaction); }
    else if (commandName === "bonk") { await cmdBonk(interaction); }
    else if (commandName === "cat") { await cmdCat(interaction); }
    else if (commandName === "dog") { await cmdDog(interaction); }
    else if (commandName === "meme") { await cmdMeme(interaction); }
    // === EXTRA 100+ ===
    else if (commandName === "ping2") { await X.cmdPing2(interaction); }
    else if (commandName === "serverage") { await X.cmdServerage(interaction); }
    else if (commandName === "userage") { await X.cmdUserage(interaction); }
    else if (commandName === "joinedat") { await X.cmdJoinedAt(interaction); }
    else if (commandName === "boosters") { await X.cmdBoosters(interaction); }
    else if (commandName === "admins") { await X.cmdAdmins(interaction); }
    else if (commandName === "botlist") { await X.cmdBots(interaction); }
    else if (commandName === "online") { await X.cmdOnline(interaction); }
    else if (commandName === "invites") { await X.cmdInvites(interaction); }
    else if (commandName === "createinvite") { await X.cmdCreateInvite(interaction); }
    else if (commandName === "weather") { await X.cmdWeather(interaction); }
    else if (commandName === "translate") { await X.cmdTranslate(interaction); }
    else if (commandName === "calc") { await X.cmdCalc(interaction); }
    else if (commandName === "base64") { await X.cmdBase64(interaction); }
    else if (commandName === "hash") { await X.cmdHash(interaction); }
    else if (commandName === "qr") { await X.cmdQr(interaction); }
    else if (commandName === "color") { await X.cmdColor(interaction); }
    else if (commandName === "shorten") { await X.cmdShorten(interaction); }
    else if (commandName === "timestamp") { await X.cmdTimestamp(interaction); }
    else if (commandName === "stopwatch") { await X.cmdStopwatch(interaction); }
    else if (commandName === "coin2") { await X.cmdCoin(interaction); }
    else if (commandName === "number") { await X.cmdNumber(interaction); }
    else if (commandName === "password") { await X.cmdPassword(interaction); }
    else if (commandName === "reverseserver") { await X.cmdReverseServer(interaction); }
    else if (commandName === "voicekick") { await X.cmdVoicekick(interaction); }
    else if (commandName === "voicemute") { await X.cmdVoicemute(interaction); }
    else if (commandName === "voiceunmute") { await X.cmdVoiceunmute(interaction); }
    else if (commandName === "voicedeafen") { await X.cmdVoicedeafen(interaction); }
    else if (commandName === "voiceundeafen") { await X.cmdVoiceundeafen(interaction); }
    else if (commandName === "voicemove") { await X.cmdVoicemove(interaction); }
    else if (commandName === "voicedisconnectall") { await X.cmdVoicedisconnectall(interaction); }
    else if (commandName === "setprefix") { await X.cmdSetPrefix(interaction); }
    else if (commandName === "setwelcomechannel") { await X.cmdSetWelcomeChannel(interaction); }
    else if (commandName === "setgoodbyechannel") { await X.cmdSetGoodbyeChannel(interaction); }
    else if (commandName === "setlogchannel") { await X.cmdSetLogChannel(interaction); }
    else if (commandName === "setautorole") { await X.cmdSetAutorole(interaction); }
    else if (commandName === "setconfessionchannel") { await X.cmdSetConfessionChannel(interaction); }
    else if (commandName === "toggleautomod") { await X.cmdToggleAutomod(interaction); }
    else if (commandName === "toggleantinuke") { await X.cmdToggleAntinuke(interaction); }
    else if (commandName === "toggleantiraid") { await X.cmdToggleAntiraid(interaction); }
    else if (commandName === "toggleleveling") { await X.cmdToggleLeveling(interaction); }
    else if (commandName === "toggleeconomy") { await X.cmdToggleEconomy(interaction); }
    else if (commandName === "viewconfig") { await X.cmdViewConfig(interaction); }
    else if (commandName === "giveaway") { await X.cmdGiveaway(interaction); }
    else if (commandName === "giveawayend") { await X.cmdGiveawayEnd(interaction); }
    else if (commandName === "vote") { await X.cmdVote(interaction); }
    else if (commandName === "suggestion") { await X.cmdSuggestion(interaction); }
    else if (commandName === "rr-add") { await X.cmdRRAdd(interaction); }
    else if (commandName === "rr-remove") { await X.cmdRRRemove(interaction); }
    else if (commandName === "rr-list") { await X.cmdRRList(interaction); }
    else if (commandName === "ticket") { await X.cmdTicket(interaction); }
    else if (commandName === "ticketclose") { await X.cmdTicketClose(interaction); }
    else if (commandName === "serverstats") { await X.cmdServerstats(interaction); }
    else if (commandName === "boostlevel") { await X.cmdBoostlevel(interaction); }
    else if (commandName === "inviteleaderboard") { await X.cmdInvitesLeaderboard(interaction); }
    else if (commandName === "profile") { await X.cmdProfile(interaction); }
    else if (commandName === "dailyquote") { await X.cmdDailyQuote(interaction); }
    else if (commandName === "fortune") { await X.cmdFortune(interaction); }
    else if (commandName === "magic8") { await X.cmdMagic8(interaction); }
    else if (commandName === "rate") { await X.cmdRate(interaction); }
    else if (commandName === "wouldyourather") { await X.cmdWouldyourather(interaction); }
    else if (commandName === "truth") { await X.cmdTruth(interaction); }
    else if (commandName === "dare") { await X.cmdDare(interaction); }
    else if (commandName === "think") { await X.cmdThink(interaction); }
    else if (commandName === "cringe") { await X.cmdCringe(interaction); }
    else if (commandName === "simp") { await X.cmdSimp(interaction); }
    else if (commandName === "sus") { await X.cmdSus(interaction); }
    else if (commandName === "choose10") { await X.cmdChoose10(interaction); }
    else if (commandName === "binary") { await X.cmdBinary(interaction); }
    else if (commandName === "morse") { await X.cmdMorse(interaction); }
    else if (commandName === "piglatin") { await X.cmdPigLatin(interaction); }
    else if (commandName === "owo") { await X.cmdOwo(interaction); }
    else if (commandName === "zalgo") { await X.cmdZalgo(interaction); }
    else if (commandName === "caps") { await X.cmdCaps(interaction); }
    else if (commandName === "lower") { await X.cmdLower(interaction); }
    else if (commandName === "length") { await X.cmdLength(interaction); }
    else if (commandName === "avatar2") { await X.cmdAvatar2(interaction); }
    else if (commandName === "banner") { await X.cmdBanner(interaction); }
    else if (commandName === "selfroles") { await X.cmdSelfroles(interaction); }
    else if (commandName === "announce") { await X.cmdAnnounce(interaction); }
    else if (commandName === "inviteme") { await X.cmdInviteMe(interaction); }
    else if (commandName === "joinsupport") { await X.cmdJoinSupport(interaction); }
    else if (commandName === "credits") { await X.cmdCredits(interaction); }
    else if (commandName === "report") { await X.cmdReport(interaction); }
    else if (commandName === "afklist") { await X.cmdAfkList(interaction); }
    else if (commandName === "myreminders") { await X.cmdRemindersMy(interaction); }
    else if (commandName === "confesslist") { await X.cmdConfessList(interaction); }
    else if (commandName === "topcoins") { await X.cmdLeaderboardRich(interaction); }
    else if (commandName === "topxp") { await X.cmdLeaderboardXp(interaction); }
    else if (commandName === "insult") { await X.cmdInsult(interaction); }
    else if (commandName === "russian") { await X.cmdRussian(interaction); }
    else if (commandName === "luck") { await X.cmdLuck(interaction); }
    else if (commandName === "wisdom") { await X.cmdWisdom(interaction); }
    else if (commandName === "advice") { await X.cmdAdvice(interaction); }
    else if (commandName === "joke") { await X.cmdJoke(interaction); }
    else if (commandName === "fact") { await X.cmdFact(interaction); }
    else if (commandName === "typerace") { await X.cmdTypeRace(interaction); }
    else if (commandName === "pikachu") { await X.cmdPikachu(interaction); }
  } catch (e) {
    console.error(e);
    if (!interaction.replied) {
      await interaction.reply({ content: "❌ Có lỗi xảy ra, thử lại sau nhé.", ephemeral: true }).catch(() => null);
    }
  }
});

async function sendModLog(guildId: string, title: string, target: string, moderator: string, reason: string) {
  const cfg = await getConfig(guildId);
  if (!cfg?.mod_log_channel_id) return;
  const guild = client.guilds.cache.get(guildId);
  const ch = await guild?.channels.fetch(cfg.mod_log_channel_id).catch(() => null);
  if (!ch || ch.type !== ChannelType.GuildText) return;
  const e = new EmbedBuilder()
    .setTitle(title)
    .setColor(0x5865f2)
    .setDescription(`**Target:** ${target}\n**Moderator:** ${moderator}\n**Reason:** ${reason}`)
    .setTimestamp();
  await (ch as TextChannel).send({ embeds: [e] }).catch(() => null);
}

client.login(TOKEN);