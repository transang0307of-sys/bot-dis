import {
  EmbedBuilder,
  PermissionsBitField,
  type ChatInputCommandInteraction,
  type GuildMember,
  type TextChannel,
  ChannelType,
} from "discord.js";
import { logAction, addWarning, db } from "./db.js";
import { BRAND_COLOR } from "./constants.js";

function checkPerm(i: ChatInputCommandInteraction, flag: bigint, name: string) {
  if (!i.memberPermissions?.has(flag)) {
    i.reply({ content: `❌ Bạn không có quyền **${name}**.`, ephemeral: true }).catch(() => null);
    return false;
  }
  return true;
}

export async function cmdSoftban(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.BanMembers, "Ban Members")) return;
  const u = i.options.getUser("user", true);
  const reason = i.options.getString("reason") ?? "Không có lý do";
  await i.guild!.members.ban(u.id, { deleteMessageSeconds: 86400, reason: `Softban: ${reason}` }).catch(() => null);
  await i.guild!.members.unban(u.id, "Softban auto-unban").catch(() => null);
  await logAction({ guild_id: i.guild!.id, action: "softban", target_user_id: u.id, target_username: u.username, moderator_id: i.user.id, moderator_username: i.user.username, reason });
  await i.reply(`🪶 Đã softban **${u.username}** (xoá tin 24h, không ban vĩnh viễn).`);
}

export async function cmdUnban(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.BanMembers, "Ban Members")) return;
  const id = i.options.getString("user_id", true);
  const ok = await i.guild!.members.unban(id).then(() => true).catch(() => false);
  if (!ok) return i.reply({ content: "❌ Không tìm thấy user bị ban hoặc thiếu quyền.", ephemeral: true });
  await logAction({ guild_id: i.guild!.id, action: "unban", target_user_id: id, moderator_id: i.user.id, moderator_username: i.user.username });
  await i.reply(`✅ Đã unban \`${id}\`.`);
}

export async function cmdBanlist(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.BanMembers, "Ban Members")) return;
  const bans = await i.guild!.bans.fetch().catch(() => null);
  if (!bans || bans.size === 0) return i.reply({ content: "✨ Server chưa ban ai.", ephemeral: true });
  const list = bans.first(20)!.map((b, idx) => `**${idx + 1}.** ${b.user.tag} \`${b.user.id}\` — ${b.reason ?? "không lý do"}`).join("\n");
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`🚫 Danh sách ban (${bans.size})`).setDescription(list)], ephemeral: true });
}

export async function cmdMassban(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.Administrator, "Administrator")) return;
  const ids = i.options.getString("ids", true).split(/[\s,]+/).filter((x) => /^\d{17,20}$/.test(x));
  if (!ids.length) return i.reply({ content: "❌ Không có ID nào hợp lệ.", ephemeral: true });
  await i.deferReply({ ephemeral: true });
  let ok = 0;
  for (const id of ids) {
    const r = await i.guild!.members.ban(id, { reason: "Massban" }).then(() => true).catch(() => false);
    if (r) ok++;
  }
  await i.editReply(`🔨 Đã ban **${ok}/${ids.length}** ID.`);
}

export async function cmdNickname(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageNicknames, "Manage Nicknames")) return;
  const u = i.options.getUser("user", true);
  const nick = i.options.getString("nickname") ?? null;
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  if (!m) return i.reply({ content: "❌ Không tìm thấy member.", ephemeral: true });
  await m.setNickname(nick).catch(() => null);
  await i.reply(nick ? `✏️ Đổi nickname **${u.username}** → **${nick}**` : `✏️ Reset nickname **${u.username}**`);
}

export async function cmdResetnick(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageNicknames, "Manage Nicknames")) return;
  const u = i.options.getUser("user", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.setNickname(null).catch(() => null);
  await i.reply(`✏️ Đã reset nickname của **${u.username}**.`);
}

export async function cmdPurgeUser(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageMessages, "Manage Messages")) return;
  const u = i.options.getUser("user", true);
  const amount = i.options.getInteger("amount") ?? 50;
  const ch = i.channel as TextChannel;
  const msgs = await ch.messages.fetch({ limit: 100 });
  const target = msgs.filter((m) => m.author.id === u.id).first(Math.min(amount, 100));
  await ch.bulkDelete(target, true).catch(() => null);
  await i.reply({ content: `🧹 Đã xoá **${target.length}** tin của ${u.username}.`, ephemeral: true });
}

export async function cmdPurgeBots(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageMessages, "Manage Messages")) return;
  const ch = i.channel as TextChannel;
  const msgs = await ch.messages.fetch({ limit: 100 });
  const target = msgs.filter((m) => m.author.bot);
  const deleted = await ch.bulkDelete(target, true).catch(() => null);
  await i.reply({ content: `🤖 Đã xoá **${deleted?.size ?? 0}** tin của bot.`, ephemeral: true });
}

export async function cmdPurgeLinks(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageMessages, "Manage Messages")) return;
  const ch = i.channel as TextChannel;
  const msgs = await ch.messages.fetch({ limit: 100 });
  const target = msgs.filter((m) => /https?:\/\//i.test(m.content));
  const deleted = await ch.bulkDelete(target, true).catch(() => null);
  await i.reply({ content: `🔗 Đã xoá **${deleted?.size ?? 0}** tin có link.`, ephemeral: true });
}

export async function cmdWarnRemove(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ModerateMembers, "Moderate Members")) return;
  const u = i.options.getUser("user", true);
  const { error } = await db.from("warnings").delete().eq("guild_id", i.guild!.id).eq("user_id", u.id);
  if (error) return i.reply({ content: `❌ ${error.message}`, ephemeral: true });
  await i.reply(`🧽 Đã xoá tất cả cảnh cáo của **${u.username}**.`);
}

export async function cmdNote(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ModerateMembers, "Moderate Members")) return;
  const u = i.options.getUser("user", true);
  const note = i.options.getString("note", true);
  await addWarning({ guild_id: i.guild!.id, user_id: u.id, username: u.username, moderator_id: i.user.id, reason: `[NOTE] ${note}` });
  await i.reply({ content: `📝 Đã lưu ghi chú cho **${u.username}**.`, ephemeral: true });
}

export async function cmdRoleAdd(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const u = i.options.getUser("user", true);
  const r = i.options.getRole("role", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.roles.add(r.id).catch(() => null);
  await i.reply(`✨ Đã thêm role **${r.name}** cho **${u.username}**.`);
}

export async function cmdRoleRemove(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const u = i.options.getUser("user", true);
  const r = i.options.getRole("role", true);
  const m = await i.guild!.members.fetch(u.id).catch(() => null);
  await m?.roles.remove(r.id).catch(() => null);
  await i.reply(`🗑️ Đã gỡ role **${r.name}** khỏi **${u.username}**.`);
}

export async function cmdRoleAll(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.Administrator, "Administrator")) return;
  const r = i.options.getRole("role", true);
  await i.deferReply();
  const members = await i.guild!.members.fetch();
  let ok = 0;
  for (const [, m] of members) {
    if (!m.user.bot) {
      await (m as GuildMember).roles.add(r.id).catch(() => null);
      ok++;
    }
  }
  await i.editReply(`✅ Đã thêm role **${r.name}** cho **${ok}** member.`);
}

export async function cmdRoleBots(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.Administrator, "Administrator")) return;
  const r = i.options.getRole("role", true);
  await i.deferReply();
  const members = await i.guild!.members.fetch();
  let ok = 0;
  for (const [, m] of members) {
    if (m.user.bot) { await (m as GuildMember).roles.add(r.id).catch(() => null); ok++; }
  }
  await i.editReply(`🤖 Đã thêm role **${r.name}** cho **${ok}** bot.`);
}

export async function cmdRoleInfo(i: ChatInputCommandInteraction) {
  const r = i.options.getRole("role", true);
  const e = new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`🎭 ${r.name}`)
    .addFields(
      { name: "ID", value: r.id, inline: true },
      { name: "Màu", value: String(("hexColor" in r ? r.hexColor : "—")), inline: true },
      { name: "Member", value: String(("members" in r ? (r.members as { size: number }).size : "?")), inline: true },
      { name: "Position", value: String(r.position), inline: true },
      { name: "Mention", value: r.toString(), inline: true },
    );
  await i.reply({ embeds: [e] });
}

export async function cmdRoleCreate(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const name = i.options.getString("name", true);
  const color = i.options.getString("color") ?? undefined;
  const r = await i.guild!.roles.create({ name, color: color as `#${string}` | undefined }).catch(() => null);
  if (!r) return i.reply({ content: "❌ Tạo role thất bại.", ephemeral: true });
  await i.reply(`✨ Đã tạo role ${r.toString()}.`);
}

export async function cmdRoleDelete(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const r = i.options.getRole("role", true);
  await i.guild!.roles.delete(r.id, "Xoá bằng /roledelete").catch(() => null);
  await i.reply(`🗑️ Đã xoá role **${r.name}**.`);
}

export async function cmdRoleColor(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const r = i.options.getRole("role", true);
  const color = i.options.getString("color", true);
  const role = await i.guild!.roles.fetch(r.id);
  await role?.setColor(color as `#${string}`).catch(() => null);
  await i.reply(`🎨 Đã đổi màu role **${r.name}** → \`${color}\`.`);
}

export async function cmdRoleRename(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageRoles, "Manage Roles")) return;
  const r = i.options.getRole("role", true);
  const name = i.options.getString("name", true);
  const role = await i.guild!.roles.fetch(r.id);
  await role?.setName(name).catch(() => null);
  await i.reply(`✏️ Đã đổi tên role thành **${name}**.`);
}

export async function cmdRoles(i: ChatInputCommandInteraction) {
  const list = i.guild!.roles.cache.sort((a, b) => b.position - a.position).map((r) => `${r} \`${r.id}\``).slice(0, 30).join("\n");
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`🎭 Roles (${i.guild!.roles.cache.size})`).setDescription(list || "—")], ephemeral: true });
}

export async function cmdChannelCreate(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const name = i.options.getString("name", true);
  const type = i.options.getString("type") ?? "text";
  const ch = await i.guild!.channels.create({
    name,
    type: type === "voice" ? ChannelType.GuildVoice : type === "category" ? ChannelType.GuildCategory : ChannelType.GuildText,
  }).catch(() => null);
  if (!ch) return i.reply({ content: "❌ Tạo kênh thất bại.", ephemeral: true });
  await i.reply(`✨ Đã tạo ${ch.toString()}.`);
}

export async function cmdChannelDelete(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const ch = i.options.getChannel("channel") ?? i.channel;
  if (!ch || !("delete" in ch)) return i.reply({ content: "❌ Kênh không hợp lệ.", ephemeral: true });
  await (ch as { delete: () => Promise<unknown> }).delete().catch(() => null);
  await i.reply({ content: `🗑️ Đã xoá kênh.`, ephemeral: true }).catch(() => null);
}

export async function cmdChannelRename(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const name = i.options.getString("name", true);
  await (i.channel as TextChannel).setName(name).catch(() => null);
  await i.reply(`✏️ Đổi tên kênh → **${name}**`);
}

export async function cmdChannelTopic(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const topic = i.options.getString("topic", true);
  await (i.channel as TextChannel).setTopic(topic).catch(() => null);
  await i.reply(`✏️ Đổi mô tả kênh.`);
}

export async function cmdChannelHide(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  await (i.channel as TextChannel).permissionOverwrites.edit(i.guild!.roles.everyone, { ViewChannel: false }).catch(() => null);
  await i.reply(`🙈 Đã ẩn kênh khỏi @everyone.`);
}

export async function cmdChannelShow(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  await (i.channel as TextChannel).permissionOverwrites.edit(i.guild!.roles.everyone, { ViewChannel: null }).catch(() => null);
  await i.reply(`👀 Đã hiện kênh cho @everyone.`);
}

export async function cmdChannelClone(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const ch = i.channel as TextChannel;
  const cloned = await ch.clone().catch(() => null);
  if (!cloned) return i.reply({ content: "❌ Clone thất bại.", ephemeral: true });
  await i.reply({ content: `📋 Đã clone → ${cloned.toString()}`, ephemeral: true });
}

export async function cmdChannelNuke(i: ChatInputCommandInteraction) {
  if (!checkPerm(i, PermissionsBitField.Flags.ManageChannels, "Manage Channels")) return;
  const ch = i.channel as TextChannel;
  const cloned = await ch.clone().catch(() => null);
  if (!cloned) return i.reply({ content: "❌ Thất bại.", ephemeral: true });
  await cloned.setPosition(ch.position).catch(() => null);
  await ch.delete("Nuke channel").catch(() => null);
  await cloned.send("💥 **Channel đã được nuke!** Sạch sẽ tinh tươm 🧼").catch(() => null);
}
