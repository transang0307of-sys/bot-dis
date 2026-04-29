import { EmbedBuilder, type ChatInputCommandInteraction, ChannelType } from "discord.js";
import { BRAND_COLOR, INVITE_URL, SUPPORT_INVITE, BRAND_NAME } from "./constants.js";

export async function cmdSupport(i: ChatInputCommandInteraction) {
  await i.reply({
    embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`💬 Server hỗ trợ ${BRAND_NAME}`)
      .setDescription(`Vào đây để được hỗ trợ, report bug, đóng góp ý tưởng:\n${SUPPORT_INVITE}`)],
    ephemeral: true,
  });
}

export async function cmdBotinfo(i: ChatInputCommandInteraction) {
  const c = i.client;
  const e = new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`🤖 ${BRAND_NAME}`)
    .setThumbnail(c.user!.displayAvatarURL())
    .addFields(
      { name: "Servers", value: String(c.guilds.cache.size), inline: true },
      { name: "Users (cache)", value: String(c.users.cache.size), inline: true },
      { name: "Ping", value: `${c.ws.ping}ms`, inline: true },
      { name: "Uptime", value: `<t:${Math.floor((Date.now() - c.uptime!) / 1000)}:R>`, inline: true },
      { name: "Mời bot", value: `[Click](${INVITE_URL})`, inline: true },
      { name: "Hỗ trợ", value: `[Click](${SUPPORT_INVITE})`, inline: true },
    );
  await i.reply({ embeds: [e] });
}

export async function cmdMembercount(i: ChatInputCommandInteraction) {
  const g = i.guild!;
  const members = await g.members.fetch();
  const humans = members.filter((m) => !m.user.bot).size;
  const bots = members.size - humans;
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(`👥 ${g.name}`)
    .addFields(
      { name: "Tổng", value: String(g.memberCount), inline: true },
      { name: "Người", value: String(humans), inline: true },
      { name: "Bot", value: String(bots), inline: true },
    )] });
}

export async function cmdRoleCount(i: ChatInputCommandInteraction) {
  await i.reply(`🎭 Server có **${i.guild!.roles.cache.size}** role.`);
}

export async function cmdChannelCount(i: ChatInputCommandInteraction) {
  const ch = i.guild!.channels.cache;
  const text = ch.filter((c) => c.type === ChannelType.GuildText).size;
  const voice = ch.filter((c) => c.type === ChannelType.GuildVoice).size;
  const cat = ch.filter((c) => c.type === ChannelType.GuildCategory).size;
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle("📺 Kênh")
    .addFields(
      { name: "Text", value: String(text), inline: true },
      { name: "Voice", value: String(voice), inline: true },
      { name: "Category", value: String(cat), inline: true },
    )] });
}

export async function cmdEmojis(i: ChatInputCommandInteraction) {
  const list = i.guild!.emojis.cache.map((e) => e.toString()).slice(0, 50).join(" ");
  await i.reply({ content: list || "Server chưa có emoji.", ephemeral: true });
}

export async function cmdStickers(i: ChatInputCommandInteraction) {
  const stickers = await i.guild!.stickers.fetch();
  await i.reply({ content: `🎴 Server có **${stickers.size}** sticker.`, ephemeral: true });
}

export async function cmdServericon(i: ChatInputCommandInteraction) {
  const url = i.guild!.iconURL({ size: 1024 });
  if (!url) return i.reply("Server chưa có icon.");
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(i.guild!.name).setImage(url)] });
}

export async function cmdServerbanner(i: ChatInputCommandInteraction) {
  const url = i.guild!.bannerURL({ size: 1024 });
  if (!url) return i.reply("Server chưa có banner.");
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(url)] });
}

export async function cmdUserbanner(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const fetched = await i.client.users.fetch(u.id, { force: true });
  const url = fetched.bannerURL({ size: 1024 });
  if (!url) return i.reply(`${u.username} chưa có banner.`);
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(u.username).setImage(url)] });
}

export async function cmdRoleMembers(i: ChatInputCommandInteraction) {
  const r = i.options.getRole("role", true);
  const role = await i.guild!.roles.fetch(r.id);
  const members = role?.members.first(20).map((m) => m.user.username).join(", ") ?? "—";
  await i.reply({ content: `🎭 **${r.name}** (${role?.members.size ?? 0}): ${members}`, ephemeral: true });
}

export async function cmdFirstmessage(i: ChatInputCommandInteraction) {
  const ch = i.channel;
  if (!ch || !("messages" in ch)) return i.reply({ content: "Không hỗ trợ ở đây.", ephemeral: true });
  const msgs = await ch.messages.fetch({ after: "0", limit: 1 });
  const first = msgs.first();
  if (!first) return i.reply("Không tìm thấy.");
  await i.reply(`📜 [Tin đầu tiên](${first.url}) bởi **${first.author.username}**`);
}

export async function cmdSnowflake(i: ChatInputCommandInteraction) {
  const id = i.options.getString("id", true);
  if (!/^\d{17,20}$/.test(id)) return i.reply({ content: "ID không hợp lệ.", ephemeral: true });
  const ts = (BigInt(id) >> 22n) + 1420070400000n;
  await i.reply(`🆔 \`${id}\` được tạo lúc <t:${Number(ts) / 1000 | 0}:F>`);
}

export async function cmdShard(i: ChatInputCommandInteraction) {
  await i.reply(`🛰️ Shard: ${i.guild?.shardId ?? "?"} | Ping: ${i.client.ws.ping}ms`);
}

export async function cmdUptime(i: ChatInputCommandInteraction) {
  const ms = i.client.uptime ?? 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  await i.reply(`⏱️ Uptime: **${h}h ${m}m**`);
}

export async function cmdInviteBot(i: ChatInputCommandInteraction) {
  await i.reply({ content: `🔗 Mời bot vào server: ${INVITE_URL}`, ephemeral: true });
}
