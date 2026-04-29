import {
  EmbedBuilder, PermissionsBitField, ChannelType,
  type ChatInputCommandInteraction, type TextChannel, type GuildMember,
} from "discord.js";
import { BRAND_COLOR, INVITE_URL, SUPPORT_INVITE } from "./constants.js";

const requireAdmin = (i: ChatInputCommandInteraction) => {
  if (!i.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
    i.reply({ content: "❌ Cần quyền Administrator.", ephemeral: true });
    return false;
  }
  return true;
};
const requireManageGuild = (i: ChatInputCommandInteraction) => {
  if (!i.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) {
    i.reply({ content: "❌ Cần quyền Manage Server.", ephemeral: true });
    return false;
  }
  return true;
};

// ========= UTILITIES =========
export async function cmdPing2(i: ChatInputCommandInteraction) {
  const s = Date.now();
  await i.reply({ content: "Pinging...", ephemeral: true });
  await i.editReply(`🏓 Pong! **${Date.now() - s}ms** — WS: **${i.client.ws.ping}ms**`);
}
export async function cmdServerage(i: ChatInputCommandInteraction) {
  const days = Math.floor((Date.now() - i.guild!.createdTimestamp) / 86400000);
  await i.reply(`📆 Server đã tồn tại **${days}** ngày.`);
}
export async function cmdUserage(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const days = Math.floor((Date.now() - u.createdTimestamp) / 86400000);
  await i.reply(`👤 Tài khoản ${u.username} đã tạo **${days}** ngày trước.`);
}
export async function cmdJoinedAt(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  if (!m?.joinedAt) return i.reply("Không có thông tin.");
  await i.reply(`📅 ${u.username} join server ngày **${m.joinedAt.toLocaleDateString("vi-VN")}**.`);
}
export async function cmdBoosters(i: ChatInputCommandInteraction) {
  const boosters = i.guild!.members.cache.filter((m) => m.premiumSince);
  if (!boosters.size) return i.reply("💎 Server chưa có booster.");
  const list = boosters.map((m) => `• ${m.user.username}`).slice(0, 20).join("\n");
  await i.reply({ embeds: [new EmbedBuilder().setTitle(`💎 Boosters (${boosters.size})`).setColor(0xf47fff).setDescription(list)] });
}
export async function cmdAdmins(i: ChatInputCommandInteraction) {
  const admins = i.guild!.members.cache.filter((m) => !m.user.bot && m.permissions.has(PermissionsBitField.Flags.Administrator));
  const list = admins.map((m) => `• ${m.user.username}`).slice(0, 20).join("\n") || "—";
  await i.reply({ embeds: [new EmbedBuilder().setTitle(`👑 Administrators (${admins.size})`).setColor(BRAND_COLOR).setDescription(list)] });
}
export async function cmdBots(i: ChatInputCommandInteraction) {
  const bots = i.guild!.members.cache.filter((m) => m.user.bot);
  const list = bots.map((m) => `• ${m.user.username}`).slice(0, 20).join("\n") || "—";
  await i.reply({ embeds: [new EmbedBuilder().setTitle(`🤖 Bots (${bots.size})`).setColor(BRAND_COLOR).setDescription(list)] });
}
export async function cmdOnline(i: ChatInputCommandInteraction) {
  const total = i.guild!.memberCount;
  await i.reply(`📊 Tổng thành viên: **${total}**`);
}
export async function cmdInvites(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const invs = await i.guild!.invites.fetch().catch(() => null);
  if (!invs?.size) return i.reply("Không có invite.");
  const list = invs.map((v) => `• \`${v.code}\` — ${v.uses ?? 0} uses — ${v.inviter?.username ?? "—"}`).slice(0, 15).join("\n");
  await i.reply({ embeds: [new EmbedBuilder().setTitle(`🔗 Invites (${invs.size})`).setColor(BRAND_COLOR).setDescription(list)] });
}
export async function cmdCreateInvite(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const ch = i.channel as TextChannel;
  const inv = await ch.createInvite({ maxAge: 0, maxUses: 0 }).catch(() => null);
  if (!inv) return i.reply({ content: "❌ Không tạo được invite.", ephemeral: true });
  await i.reply(`🔗 Invite mới: ${inv.url}`);
}
export async function cmdWeather(i: ChatInputCommandInteraction) {
  const city = i.options.getString("city", true);
  try {
    const r = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=3`).then((x) => x.text());
    await i.reply(`🌤️ ${r}`);
  } catch {
    await i.reply("Không lấy được thời tiết.");
  }
}
export async function cmdTranslate(i: ChatInputCommandInteraction) {
  const text = i.options.getString("text", true);
  const to = i.options.getString("to") ?? "vi";
  try {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${to}&dt=t&q=${encodeURIComponent(text)}`).then((x) => x.json());
    const out = (r[0] as [string, string][])?.map((x) => x[0]).join("") ?? "?";
    await i.reply(`🌐 **${to}:** ${out}`);
  } catch {
    await i.reply("Không dịch được.");
  }
}
export async function cmdCalc(i: ChatInputCommandInteraction) {
  const expr = i.options.getString("expression", true);
  if (!/^[\d+\-*/.() \s]+$/.test(expr)) return i.reply({ content: "❌ Biểu thức không hợp lệ.", ephemeral: true });
  try {
    const r = Function(`"use strict";return(${expr})`)();
    await i.reply(`🧮 \`${expr}\` = **${r}**`);
  } catch {
    await i.reply({ content: "❌ Lỗi tính toán.", ephemeral: true });
  }
}
export async function cmdBase64(i: ChatInputCommandInteraction) {
  const mode = i.options.getString("mode", true);
  const text = i.options.getString("text", true);
  try {
    const out = mode === "encode" ? Buffer.from(text).toString("base64") : Buffer.from(text, "base64").toString("utf-8");
    await i.reply(`\`\`\`\n${out.slice(0, 1900)}\n\`\`\``);
  } catch {
    await i.reply({ content: "❌ Lỗi.", ephemeral: true });
  }
}
export async function cmdHash(i: ChatInputCommandInteraction) {
  const text = i.options.getString("text", true);
  const { createHash } = await import("crypto");
  const md5 = createHash("md5").update(text).digest("hex");
  const sha = createHash("sha256").update(text).digest("hex");
  await i.reply(`\`\`\`\nMD5:    ${md5}\nSHA256: ${sha}\n\`\`\``);
}
export async function cmdQr(i: ChatInputCommandInteraction) {
  const text = i.options.getString("text", true);
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(text)}`;
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(url)] });
}
export async function cmdColor(i: ChatInputCommandInteraction) {
  const hex = (i.options.getString("hex", true) || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return i.reply({ content: "❌ Hex không hợp lệ (VD: 5865f2).", ephemeral: true });
  const img = `https://singlecolorimage.com/get/${hex}/200x200`;
  await i.reply({ embeds: [new EmbedBuilder().setColor(parseInt(hex, 16)).setTitle(`#${hex.toUpperCase()}`).setImage(img)] });
}
export async function cmdShorten(i: ChatInputCommandInteraction) {
  const url = i.options.getString("url", true);
  try {
    const r = await fetch(`https://is.gd/create.php?format=json&url=${encodeURIComponent(url)}`).then((x) => x.json());
    await i.reply(`🔗 ${r.shorturl ?? "—"}`);
  } catch {
    await i.reply("Không rút gọn được.");
  }
}
export async function cmdTimestamp(i: ChatInputCommandInteraction) {
  const t = Math.floor(Date.now() / 1000);
  await i.reply(`⏰ \`${t}\` — <t:${t}:F> (<t:${t}:R>)`);
}
export async function cmdStopwatch(i: ChatInputCommandInteraction) {
  await i.reply({ content: `⏱️ Stopwatch bắt đầu: <t:${Math.floor(Date.now() / 1000)}:R>`, ephemeral: false });
}
export async function cmdCoin(i: ChatInputCommandInteraction) {
  const r = Math.random() < 0.5 ? "Ngửa 🪙" : "Sấp 🔄";
  await i.reply(`🪙 Kết quả: **${r}**`);
}
export async function cmdNumber(i: ChatInputCommandInteraction) {
  const min = i.options.getInteger("min") ?? 1;
  const max = i.options.getInteger("max") ?? 100;
  if (min >= max) return i.reply({ content: "min phải < max.", ephemeral: true });
  await i.reply(`🔢 **${min + Math.floor(Math.random() * (max - min + 1))}** (${min}–${max})`);
}
export async function cmdPassword(i: ChatInputCommandInteraction) {
  const len = Math.min(64, Math.max(8, i.options.getInteger("length") ?? 16));
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let p = "";
  for (let j = 0; j < len; j++) p += chars[Math.floor(Math.random() * chars.length)];
  await i.reply({ content: `🔐 \`${p}\``, ephemeral: true });
}
export async function cmdReverseServer(i: ChatInputCommandInteraction) {
  await i.reply(`🔄 Tên server đảo ngược: **${i.guild!.name.split("").reverse().join("")}**`);
}

// ========= VOICE =========
export async function cmdVoicekick(i: ChatInputCommandInteraction) {
  if (!i.memberPermissions?.has(PermissionsBitField.Flags.MoveMembers)) return i.reply({ content: "❌ Cần quyền Move Members.", ephemeral: true });
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  if (!m?.voice.channel) return i.reply({ content: "User không trong voice.", ephemeral: true });
  await m.voice.disconnect().catch(() => null);
  await i.reply(`🎤 Đã kick ${u.username} khỏi voice.`);
}
export async function cmdVoicemute(i: ChatInputCommandInteraction) {
  if (!i.memberPermissions?.has(PermissionsBitField.Flags.MuteMembers)) return i.reply({ content: "❌ Cần quyền Mute Members.", ephemeral: true });
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  if (!m?.voice.channel) return i.reply({ content: "User không trong voice.", ephemeral: true });
  await m.voice.setMute(true).catch(() => null);
  await i.reply(`🔇 Đã mute ${u.username} trong voice.`);
}
export async function cmdVoiceunmute(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.voice.setMute(false).catch(() => null);
  await i.reply(`🔊 Đã unmute ${u.username}.`);
}
export async function cmdVoicedeafen(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.voice.setDeaf(true).catch(() => null);
  await i.reply(`🔕 Đã deafen ${u.username}.`);
}
export async function cmdVoiceundeafen(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.voice.setDeaf(false).catch(() => null);
  await i.reply(`🔔 Đã bỏ deafen ${u.username}.`);
}
export async function cmdVoicemove(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const ch = i.options.getChannel("channel", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.voice.setChannel(ch.id).catch(() => null);
  await i.reply(`➡️ Đã di chuyển ${u.username}.`);
}
export async function cmdVoicedisconnectall(i: ChatInputCommandInteraction) {
  if (!requireAdmin(i)) return;
  await i.deferReply();
  let n = 0;
  for (const [, m] of i.guild!.members.cache) {
    if (m.voice.channel) { await m.voice.disconnect().catch(() => null); n++; }
  }
  await i.editReply(`📞 Đã ngắt kết nối **${n}** user khỏi voice.`);
}

// ========= CONFIG (update dashboard cfg via direct DB) =========
async function updateConfig(guildId: string, patch: Record<string, unknown>) {
  const { db, invalidateConfig } = await import("./db.js");
  await db.from("guild_configs").upsert({ guild_id: guildId, ...patch }, { onConflict: "guild_id" });
  invalidateConfig(guildId);
}
export async function cmdSetPrefix(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const p = i.options.getString("prefix", true).slice(0, 5);
  await updateConfig(i.guild!.id, { prefix: p });
  await i.reply(`✅ Prefix: \`${p}\``);
}
export async function cmdSetWelcomeChannel(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const ch = i.options.getChannel("channel", true);
  await updateConfig(i.guild!.id, { welcome_channel_id: ch.id, welcome_enabled: true });
  await i.reply(`✅ Welcome → <#${ch.id}>`);
}
export async function cmdSetGoodbyeChannel(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const ch = i.options.getChannel("channel", true);
  await updateConfig(i.guild!.id, { goodbye_channel_id: ch.id, goodbye_enabled: true });
  await i.reply(`✅ Goodbye → <#${ch.id}>`);
}
export async function cmdSetLogChannel(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const ch = i.options.getChannel("channel", true);
  await updateConfig(i.guild!.id, { mod_log_channel_id: ch.id });
  await i.reply(`✅ Mod log → <#${ch.id}>`);
}
export async function cmdSetAutorole(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const r = i.options.getRole("role", true);
  await updateConfig(i.guild!.id, { autorole_id: r.id });
  await i.reply(`✅ Auto-role → ${r.name}`);
}
export async function cmdSetConfessionChannel(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const ch = i.options.getChannel("channel", true);
  await updateConfig(i.guild!.id, { confession_channel_id: ch.id });
  await i.reply(`✅ Confession → <#${ch.id}>`);
}
export async function cmdToggleAutomod(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const state = i.options.getString("state", true) === "on";
  await updateConfig(i.guild!.id, { automod_enabled: state });
  await i.reply(`✅ Auto-mod: **${state ? "ON" : "OFF"}**`);
}
export async function cmdToggleAntinuke(i: ChatInputCommandInteraction) {
  if (!requireAdmin(i)) return;
  const state = i.options.getString("state", true) === "on";
  await updateConfig(i.guild!.id, { antinuke_enabled: state });
  await i.reply(`🔒 Anti-Nuke: **${state ? "ON" : "OFF"}**`);
}
export async function cmdToggleAntiraid(i: ChatInputCommandInteraction) {
  if (!requireAdmin(i)) return;
  const state = i.options.getString("state", true) === "on";
  await updateConfig(i.guild!.id, { antiraid_enabled: state });
  await i.reply(`⚡ Anti-Raid: **${state ? "ON" : "OFF"}**`);
}
export async function cmdToggleLeveling(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const state = i.options.getString("state", true) === "on";
  await updateConfig(i.guild!.id, { leveling_enabled: state });
  await i.reply(`🏆 Leveling: **${state ? "ON" : "OFF"}**`);
}
export async function cmdToggleEconomy(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const state = i.options.getString("state", true) === "on";
  await updateConfig(i.guild!.id, { economy_enabled: state });
  await i.reply(`💰 Economy: **${state ? "ON" : "OFF"}**`);
}
export async function cmdViewConfig(i: ChatInputCommandInteraction) {
  const { getConfig } = await import("./db.js");
  const cfg = await getConfig(i.guild!.id);
  if (!cfg) return i.reply("Chưa có cấu hình.");
  const e = new EmbedBuilder().setTitle(`⚙️ Cấu hình — ${i.guild!.name}`).setColor(BRAND_COLOR).addFields(
    { name: "Prefix", value: cfg.prefix ?? "!", inline: true },
    { name: "Welcome", value: cfg.welcome_enabled ? "✅" : "❌", inline: true },
    { name: "Auto-mod", value: cfg.automod_enabled ? "✅" : "❌", inline: true },
    { name: "Anti-Nuke", value: cfg.antinuke_enabled ? "✅" : "❌", inline: true },
    { name: "Anti-Raid", value: cfg.antiraid_enabled ? "✅" : "❌", inline: true },
    { name: "Leveling", value: cfg.leveling_enabled ? "✅" : "❌", inline: true },
    { name: "Economy", value: cfg.economy_enabled ? "✅" : "❌", inline: true },
  );
  await i.reply({ embeds: [e] });
}

// ========= GIVEAWAY =========
export async function cmdGiveaway(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const prize = i.options.getString("prize", true);
  const minutes = i.options.getInteger("minutes", true);
  const winners = i.options.getInteger("winners") ?? 1;
  const endAt = Date.now() + minutes * 60000;
  const e = new EmbedBuilder().setTitle("🎉 GIVEAWAY 🎉").setColor(0xffd700)
    .setDescription(`**Phần thưởng:** ${prize}\n**Số giải:** ${winners}\n**Kết thúc:** <t:${Math.floor(endAt / 1000)}:R>\n\nReact 🎉 để tham gia!`);
  const msg = await (i.channel as TextChannel).send({ embeds: [e] });
  await msg.react("🎉").catch(() => null);
  await i.reply({ content: "✅ Đã tạo giveaway.", ephemeral: true });
  setTimeout(async () => {
    const fresh = await msg.fetch().catch(() => null);
    if (!fresh) return;
    const react = fresh.reactions.cache.get("🎉");
    const users = (await react?.users.fetch().catch(() => null))?.filter((u) => !u.bot);
    if (!users?.size) return fresh.reply("😭 Không ai tham gia giveaway.").catch(() => null);
    const arr = [...users.values()].sort(() => Math.random() - 0.5).slice(0, winners);
    await fresh.reply(`🏆 Chúc mừng ${arr.map((u) => `<@${u.id}>`).join(", ")} đã thắng **${prize}**!`).catch(() => null);
  }, minutes * 60000);
}
export async function cmdGiveawayEnd(i: ChatInputCommandInteraction) {
  await i.reply({ content: "⚠️ Giveaway sẽ tự kết thúc theo thời gian đã đặt.", ephemeral: true });
}

// ========= REACTION ROLES =========
export async function cmdRRAdd(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const messageId = i.options.getString("message_id", true);
  const emoji = i.options.getString("emoji", true);
  const role = i.options.getRole("role", true);
  const { db } = await import("./db.js");
  await db.from("reaction_roles").insert({ guild_id: i.guild!.id, channel_id: i.channelId, message_id: messageId, emoji, role_id: role.id });
  const ch = i.channel as TextChannel;
  const msg = await ch.messages.fetch(messageId).catch(() => null);
  await msg?.react(emoji).catch(() => null);
  await i.reply({ content: `✅ Đã thêm reaction role ${emoji} → ${role.name}`, ephemeral: true });
}
export async function cmdRRRemove(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const messageId = i.options.getString("message_id", true);
  const emoji = i.options.getString("emoji", true);
  const { db } = await import("./db.js");
  await db.from("reaction_roles").delete().eq("guild_id", i.guild!.id).eq("message_id", messageId).eq("emoji", emoji);
  await i.reply({ content: "✅ Đã xoá reaction role.", ephemeral: true });
}
export async function cmdRRList(i: ChatInputCommandInteraction) {
  const { db } = await import("./db.js");
  const { data } = await db.from("reaction_roles").select("message_id, emoji, role_id").eq("guild_id", i.guild!.id);
  if (!data?.length) return i.reply("Chưa có reaction role.");
  await i.reply({ embeds: [new EmbedBuilder().setTitle("🎭 Reaction Roles").setColor(BRAND_COLOR)
    .setDescription(data.slice(0, 20).map((r) => `\`${r.message_id}\` ${r.emoji} → <@&${r.role_id}>`).join("\n"))] });
}

// ========= TICKETS =========
export async function cmdTicket(i: ChatInputCommandInteraction) {
  const subject = i.options.getString("subject") ?? "Hỗ trợ";
  const { getConfig, db } = await import("./db.js");
  const cfg = await getConfig(i.guild!.id);
  if (!cfg?.ticket_enabled) return i.reply({ content: "❌ Ticket chưa được bật.", ephemeral: true });
  const ch = await i.guild!.channels.create({
    name: `ticket-${i.user.username}`.slice(0, 90),
    type: ChannelType.GuildText,
    parent: cfg.ticket_category_id || undefined,
    permissionOverwrites: [
      { id: i.guild!.roles.everyone, deny: [PermissionsBitField.Flags.ViewChannel] },
      { id: i.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
      ...(cfg.ticket_support_role_id ? [{ id: cfg.ticket_support_role_id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }] : []),
    ],
  }).catch(() => null);
  if (!ch) return i.reply({ content: "❌ Không tạo được ticket.", ephemeral: true });
  await db.from("tickets").insert({ guild_id: i.guild!.id, user_id: i.user.id, username: i.user.username, subject, channel_id: ch.id });
  await (ch as TextChannel).send(`🎫 <@${i.user.id}> Ticket của bạn: **${subject}**. Staff sẽ đến sớm.`);
  await i.reply({ content: `✅ Đã mở ticket: <#${ch.id}>`, ephemeral: true });
}
export async function cmdTicketClose(i: ChatInputCommandInteraction) {
  const { db } = await import("./db.js");
  const ch = i.channel as TextChannel;
  if (!ch.name.startsWith("ticket-")) return i.reply({ content: "Không phải ticket channel.", ephemeral: true });
  await db.from("tickets").update({ status: "closed", closed_at: new Date().toISOString() }).eq("channel_id", ch.id);
  await i.reply("🔒 Ticket sẽ đóng sau 5s.");
  setTimeout(() => ch.delete().catch(() => null), 5000);
}

// ========= SERVER STATS =========
export async function cmdServerstats(i: ChatInputCommandInteraction) {
  const g = i.guild!;
  const text = g.channels.cache.filter((c) => c.type === ChannelType.GuildText).size;
  const voice = g.channels.cache.filter((c) => c.type === ChannelType.GuildVoice).size;
  const cat = g.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).size;
  const bots = g.members.cache.filter((m) => m.user.bot).size;
  const e = new EmbedBuilder().setTitle(`📊 ${g.name}`).setColor(BRAND_COLOR).setThumbnail(g.iconURL()).addFields(
    { name: "Thành viên", value: `${g.memberCount} (${bots} bot)`, inline: true },
    { name: "Roles", value: String(g.roles.cache.size), inline: true },
    { name: "Boost", value: `${g.premiumSubscriptionCount ?? 0} (Tier ${g.premiumTier})`, inline: true },
    { name: "Text ch", value: String(text), inline: true },
    { name: "Voice ch", value: String(voice), inline: true },
    { name: "Category", value: String(cat), inline: true },
    { name: "Emoji", value: String(g.emojis.cache.size), inline: true },
    { name: "Sticker", value: String(g.stickers.cache.size), inline: true },
    { name: "Created", value: `<t:${Math.floor(g.createdTimestamp / 1000)}:R>`, inline: true },
  );
  await i.reply({ embeds: [e] });
}
export async function cmdBoostlevel(i: ChatInputCommandInteraction) {
  const g = i.guild!;
  await i.reply(`💎 Boost Tier: **${g.premiumTier}** — Boosts: **${g.premiumSubscriptionCount ?? 0}**`);
}
export async function cmdInvitesLeaderboard(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const invs = await i.guild!.invites.fetch().catch(() => null);
  if (!invs?.size) return i.reply("Không có invite.");
  const byUser = new Map<string, number>();
  for (const [, v] of invs) {
    if (!v.inviter) continue;
    byUser.set(v.inviter.username, (byUser.get(v.inviter.username) ?? 0) + (v.uses ?? 0));
  }
  const top = [...byUser.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  await i.reply({ embeds: [new EmbedBuilder().setTitle("🏆 Invite Leaderboard").setColor(BRAND_COLOR)
    .setDescription(top.map((t, idx) => `**${idx + 1}.** ${t[0]} — ${t[1]} invites`).join("\n"))] });
}

// ========= PROFILE / FUN EXTRA =========
export async function cmdProfile(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  const { getLevel, getEconomy } = await import("./db.js");
  const lvl = await getLevel(i.guild!.id, u.id);
  const eco = await getEconomy(i.guild!.id, u.id);
  const e = new EmbedBuilder().setTitle(`👤 ${u.username}`).setColor(BRAND_COLOR).setThumbnail(u.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: "Level", value: String(lvl?.level ?? 0), inline: true },
      { name: "XP", value: String(lvl?.xp ?? 0), inline: true },
      { name: "Roles", value: String((m?.roles.cache.size ?? 1) - 1), inline: true },
      { name: "Balance", value: String(eco.balance), inline: true },
      { name: "Bank", value: String(eco.bank), inline: true },
      { name: "Joined", value: m?.joinedAt?.toLocaleDateString("vi-VN") ?? "—", inline: true },
    );
  await i.reply({ embeds: [e] });
}
export async function cmdDailyQuote(i: ChatInputCommandInteraction) {
  const quotes = [
    "Hôm nay là ngày tốt nhất để bắt đầu. 🌞",
    "Sức mạnh thật sự đến từ sự kiên nhẫn. 💪",
    "Đừng so sánh hành trình của bạn với người khác. 🛤️",
    "Nỗ lực mỗi ngày, kết quả sẽ đến. ✨",
    "Mỉm cười là liều thuốc miễn phí. 😊",
  ];
  await i.reply(`💭 ${quotes[Math.floor(Math.random() * quotes.length)]}`);
}
export async function cmdFortune(i: ChatInputCommandInteraction) {
  const out = ["Đại cát 🎉", "Tiểu cát ✨", "Bình thường 😐", "Hung 😱", "Đại hung 💀"];
  await i.reply(`🔮 Vận hôm nay của ${i.user.username}: **${out[Math.floor(Math.random() * out.length)]}**`);
}
export async function cmdMagic8(i: ChatInputCommandInteraction) {
  const ans = ["Chắc chắn rồi ✅", "Rất có thể 👍", "Không chắc 🤔", "Hỏi lại sau ⏳", "Không đâu ❌", "Đừng mơ 😂", "100% luôn 💯"];
  await i.reply(`🎱 ${ans[Math.floor(Math.random() * ans.length)]}`);
}
export async function cmdRate(i: ChatInputCommandInteraction) {
  const thing = i.options.getString("thing", true);
  const score = Math.floor(Math.random() * 11);
  await i.reply(`⭐ Mình chấm **${thing}** được **${score}/10**.`);
}
export async function cmdWouldyourather(i: ChatInputCommandInteraction) {
  const qs = [
    "Bay được hay tàng hình?",
    "Không có điện thoại 1 năm hay không có internet 1 tháng?",
    "Giàu mà cô đơn hay nghèo mà hạnh phúc?",
    "Biết ngày mình chết hay biết mình chết thế nào?",
  ];
  await i.reply(`🤔 ${qs[Math.floor(Math.random() * qs.length)]}`);
}
export async function cmdTruth(i: ChatInputCommandInteraction) {
  const ts = ["Crush lớn nhất của bạn là ai?", "Lần gần nhất bạn khóc là khi nào?", "Điều xấu hổ nhất bạn từng làm?", "Bạn đã từng nói dối bố mẹ chưa?"];
  await i.reply(`🤫 **Truth:** ${ts[Math.floor(Math.random() * ts.length)]}`);
}
export async function cmdDare(i: ChatInputCommandInteraction) {
  const ds = ["Hát 1 đoạn trong voice", "Đổi avatar trong 1 giờ", "Gửi ảnh selfie trong kênh", "Nói lời yêu crush"];
  await i.reply(`😈 **Dare:** ${ds[Math.floor(Math.random() * ds.length)]}`);
}
export async function cmdThink(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const pcts = ["0%", "30%", "70%", "99%", "100%"];
  await i.reply(`💭 ${u.username} đang nghĩ về bạn **${pcts[Math.floor(Math.random() * pcts.length)]}**.`);
}
export async function cmdCringe(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`😬 Level cringe của ${u.username}: **${Math.floor(Math.random() * 101)}%**`);
}
export async function cmdSimp(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`💘 Simp level của ${u.username}: **${Math.floor(Math.random() * 101)}%**`);
}
export async function cmdSus(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`📮 ${u.username} sus: **${Math.floor(Math.random() * 101)}%** 🤨`);
}
export async function cmdChoose10(i: ChatInputCommandInteraction) {
  const opts = i.options.getString("options", true).split("|").map((s) => s.trim()).filter(Boolean);
  if (opts.length < 2) return i.reply({ content: "Cần ≥2 lựa chọn.", ephemeral: true });
  const shuffled = opts.sort(() => Math.random() - 0.5);
  await i.reply(`🏆 Xếp hạng:\n${shuffled.map((o, idx) => `${idx + 1}. ${o}`).join("\n")}`);
}
export async function cmdBinary(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  const bin = t.split("").map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" ");
  await i.reply(`\`\`\`\n${bin.slice(0, 1900)}\n\`\`\``);
}
export async function cmdMorse(i: ChatInputCommandInteraction) {
  const map: Record<string, string> = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..", " ": "/" };
  const text = i.options.getString("text", true).toLowerCase();
  const out = text.split("").map((c) => map[c] ?? c).join(" ");
  await i.reply(`\`\`\`\n${out.slice(0, 1900)}\n\`\`\``);
}
export async function cmdPigLatin(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  const out = t.split(/\s+/).map((w) => w.length > 0 ? w.slice(1) + w[0] + "ay" : w).join(" ");
  await i.reply(out.slice(0, 1900));
}
export async function cmdOwo(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  const out = t.replace(/[rl]/g, "w").replace(/[RL]/g, "W").replace(/n([aeiou])/g, "ny$1") + " owo";
  await i.reply(out.slice(0, 1900));
}
export async function cmdZalgo(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  const marks = ["\u0301", "\u0300", "\u0304", "\u0303", "\u0302", "\u030A", "\u030B", "\u0323", "\u0325", "\u0321"];
  const out = t.split("").map((c) => c + marks.slice(0, 3 + Math.floor(Math.random() * 3)).join("")).join("");
  await i.reply(out.slice(0, 1900));
}
export async function cmdCaps(i: ChatInputCommandInteraction) {
  await i.reply(i.options.getString("text", true).toUpperCase());
}
export async function cmdLower(i: ChatInputCommandInteraction) {
  await i.reply(i.options.getString("text", true).toLowerCase());
}
export async function cmdLength(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  await i.reply(`📏 Độ dài: **${t.length}** ký tự, **${t.split(/\s+/).filter(Boolean).length}** từ.`);
}
export async function cmdReminder(i: ChatInputCommandInteraction) {
  await i.reply("⏰ Dùng \`/remind\` để đặt nhắc nhở.");
}

// ========= MISC =========
export async function cmdAvatar2(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(u.displayAvatarURL({ size: 1024 }))] });
}
export async function cmdBanner(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const full = await i.client.users.fetch(u.id, { force: true });
  const url = full.bannerURL({ size: 1024 });
  if (!url) return i.reply("Không có banner.");
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(url)] });
}
export async function cmdSelfroles(i: ChatInputCommandInteraction) {
  await i.reply("Dùng `/rr-add` để thiết lập self-roles qua reaction.");
}
export async function cmdAnnounce(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const title = i.options.getString("title", true);
  const msg = i.options.getString("message", true);
  await (i.channel as TextChannel).send({ embeds: [new EmbedBuilder().setTitle(`📢 ${title}`).setDescription(msg).setColor(BRAND_COLOR).setTimestamp()] });
  await i.reply({ content: "✅ Đã gửi.", ephemeral: true });
}
export async function cmdInviteMe(i: ChatInputCommandInteraction) {
  await i.reply({ content: INVITE_URL, ephemeral: true });
}
export async function cmdJoinSupport(i: ChatInputCommandInteraction) {
  await i.reply({ content: SUPPORT_INVITE, ephemeral: true });
}
export async function cmdCredits(i: ChatInputCommandInteraction) {
  await i.reply({ embeds: [new EmbedBuilder().setTitle("✨ Credits").setColor(BRAND_COLOR)
    .setDescription("Copyright © Dkhang\nNHATAITRO BINXELAN\n\nBuilt with ❤️ for cộng đồng Việt.")] });
}
export async function cmdVote(i: ChatInputCommandInteraction) {
  const q = i.options.getString("question", true);
  const msg = await (i.channel as TextChannel).send({ embeds: [new EmbedBuilder().setTitle("🗳️ Vote").setDescription(q).setColor(BRAND_COLOR)] });
  await msg.react("👍").catch(() => null);
  await msg.react("👎").catch(() => null);
  await i.reply({ content: "✅", ephemeral: true });
}
export async function cmdSuggestion(i: ChatInputCommandInteraction) {
  const s = i.options.getString("suggestion", true);
  const msg = await (i.channel as TextChannel).send({ embeds: [new EmbedBuilder().setTitle("💡 Suggestion").setDescription(s).setColor(BRAND_COLOR).setFooter({ text: `by ${i.user.username}` })] });
  await msg.react("✅").catch(() => null);
  await msg.react("❌").catch(() => null);
  await i.reply({ content: "✅", ephemeral: true });
}
export async function cmdReport(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const reason = i.options.getString("reason", true);
  const { getConfig } = await import("./db.js");
  const cfg = await getConfig(i.guild!.id);
  if (cfg?.mod_log_channel_id) {
    const ch = await i.guild!.channels.fetch(cfg.mod_log_channel_id).catch(() => null);
    if (ch && "send" in ch) {
      await (ch as TextChannel).send({ embeds: [new EmbedBuilder().setTitle("🚩 Report").setColor(0xef4444)
        .addFields({ name: "User", value: `${u}`, inline: true }, { name: "Reporter", value: `${i.user}`, inline: true }, { name: "Reason", value: reason })] });
    }
  }
  await i.reply({ content: "✅ Đã gửi báo cáo cho staff.", ephemeral: true });
}
export async function cmdAfkList(i: ChatInputCommandInteraction) {
  const { db } = await import("./db.js");
  const { data } = await db.from("afk_status").select("user_id, reason").eq("guild_id", i.guild!.id);
  if (!data?.length) return i.reply("Không có ai đang AFK.");
  await i.reply({ embeds: [new EmbedBuilder().setTitle(`💤 AFK (${data.length})`).setColor(BRAND_COLOR)
    .setDescription(data.slice(0, 20).map((a) => `<@${a.user_id}> — ${a.reason ?? "—"}`).join("\n"))] });
}
export async function cmdRemindersMy(i: ChatInputCommandInteraction) {
  const { db } = await import("./db.js");
  const { data } = await db.from("reminders").select("message, remind_at").eq("guild_id", i.guild!.id).eq("user_id", i.user.id).eq("delivered", false).order("remind_at");
  if (!data?.length) return i.reply({ content: "Bạn không có nhắc nhở nào.", ephemeral: true });
  const list = data.slice(0, 10).map((r) => `• <t:${Math.floor(new Date(r.remind_at).getTime() / 1000)}:R> — ${r.message}`).join("\n");
  await i.reply({ content: list, ephemeral: true });
}
export async function cmdConfessList(i: ChatInputCommandInteraction) {
  if (!requireManageGuild(i)) return;
  const { db } = await import("./db.js");
  const { data } = await db.from("confessions").select("content, created_at").eq("guild_id", i.guild!.id).order("created_at", { ascending: false }).limit(10);
  if (!data?.length) return i.reply("Chưa có confession.");
  await i.reply({ embeds: [new EmbedBuilder().setTitle("💌 Confession gần nhất").setColor(0xec4899)
    .setDescription(data.map((c) => `• ${c.content.slice(0, 100)}`).join("\n"))] });
}
export async function cmdLeaderboardRich(i: ChatInputCommandInteraction) {
  const { getRichest } = await import("./db.js");
  const top = await getRichest(i.guild!.id, 10);
  if (!top.length) return i.reply("Chưa có ai có tiền.");
  await i.reply({ embeds: [new EmbedBuilder().setTitle("💎 Top Richest").setColor(0xffd700)
    .setDescription(top.map((r, idx) => `**${idx + 1}.** <@${r.user_id}> — ${r.balance.toLocaleString()}`).join("\n"))] });
}
export async function cmdLeaderboardXp(i: ChatInputCommandInteraction) {
  const { getLeaderboard } = await import("./db.js");
  const top = await getLeaderboard(i.guild!.id, 10);
  if (!top.length) return i.reply("Chưa có dữ liệu.");
  await i.reply({ embeds: [new EmbedBuilder().setTitle("🏆 XP Leaderboard").setColor(BRAND_COLOR)
    .setDescription(top.map((r, idx) => `**${idx + 1}.** ${r.username ?? r.user_id} — Lv.${r.level} (${r.xp} XP)`).join("\n"))] });
}
export async function cmdEightball(i: ChatInputCommandInteraction) {
  const ans = ["Có", "Không", "Có thể", "Chắc chắn", "Hỏi lại sau", "Không chắc"];
  await i.reply(`🎱 ${ans[Math.floor(Math.random() * ans.length)]}`);
}
export async function cmdInsult(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  const ins = ["Bạn chậm như rùa", "Brain của bạn size XS", "Bạn nhạt như nước ốc"];
  await i.reply(`😂 ${u}, ${ins[Math.floor(Math.random() * ins.length)]}. (đùa thôi nha)`);
}
export async function cmdRussian(i: ChatInputCommandInteraction) {
  const died = Math.floor(Math.random() * 6) === 0;
  await i.reply(died ? "🔫💀 BANG! Bạn trúng đạn..." : "🔫✨ Click! May mắn thoát chết.");
}
export async function cmdLuck(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`🍀 Luck của ${u.username}: **${Math.floor(Math.random() * 101)}%**`);
}
export async function cmdWisdom(i: ChatInputCommandInteraction) {
  const ws = ["Đi chậm mà chắc.", "Không có gì quý hơn thời gian.", "Học hỏi là hành trình suốt đời.", "Cẩn tắc vô áy náy."];
  await i.reply(`📚 ${ws[Math.floor(Math.random() * ws.length)]}`);
}
export async function cmdAdvice(i: ChatInputCommandInteraction) {
  try {
    const r = await fetch("https://api.adviceslip.com/advice").then((x) => x.json());
    await i.reply(`💡 ${r.slip?.advice ?? "—"}`);
  } catch {
    await i.reply("Không lấy được lời khuyên.");
  }
}
export async function cmdJoke(i: ChatInputCommandInteraction) {
  try {
    const r = await fetch("https://official-joke-api.appspot.com/random_joke").then((x) => x.json());
    await i.reply(`😂 ${r.setup}\n||${r.punchline}||`);
  } catch {
    await i.reply("Không lấy được joke.");
  }
}
export async function cmdFact(i: ChatInputCommandInteraction) {
  try {
    const r = await fetch("https://uselessfacts.jsph.pl/random.json?language=en").then((x) => x.json());
    await i.reply(`🧠 ${r.text}`);
  } catch {
    await i.reply("Không lấy được fact.");
  }
}
export async function cmdTypeRace(i: ChatInputCommandInteraction) {
  const sents = ["Con mèo ngồi trên ghế.", "Hôm nay trời rất đẹp.", "Lập trình là sáng tạo."];
  await i.reply(`⌨️ Gõ lại câu này nhanh nhất:\n> **${sents[Math.floor(Math.random() * sents.length)]}**`);
}
export async function cmdPikachu(i: ChatInputCommandInteraction) {
  await i.reply("⚡ Pika pika!");
}
