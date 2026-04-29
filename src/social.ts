import { EmbedBuilder, ChannelType, type ChatInputCommandInteraction, type TextChannel } from "discord.js";
import { getMarriage, createMarriage, divorce, listMarriages, saveConfession, setAfk, getAfk, clearAfk, addReminder, getConfig } from "./db.js";

// === Marriage ===
const pendingProposals = new Map<string, { from: string; to: string; vow: string; expires: number }>();

export async function cmdMarry(i: ChatInputCommandInteraction) {
  const target = i.options.getUser("user", true);
  const vow = i.options.getString("vow") ?? "Anh/em sẽ yêu em/anh trọn đời 💍";
  if (target.bot || target.id === i.user.id) return i.reply({ content: "❌ Không hợp lệ.", ephemeral: true });

  const mineExisting = await getMarriage(i.guild!.id, i.user.id);
  if (mineExisting) return i.reply({ content: "💔 Bạn đang trong hôn nhân khác. Phải `/divorce` trước.", ephemeral: true });
  const theirsExisting = await getMarriage(i.guild!.id, target.id);
  if (theirsExisting) return i.reply({ content: `💔 ${target.username} đã có gia đình rồi.`, ephemeral: true });

  const key = `${i.guild!.id}:${target.id}`;
  pendingProposals.set(key, { from: i.user.id, to: target.id, vow, expires: Date.now() + 5 * 60_000 });
  await i.reply({
    embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("💍 Cầu hôn!")
      .setDescription(`<@${i.user.id}> cầu hôn <@${target.id}>!\n\n💬 *${vow}*\n\n${target} hãy gõ \`/accept\` để đồng ý hoặc \`/reject\` để từ chối (5 phút).`)],
  });
}

export async function cmdAccept(i: ChatInputCommandInteraction) {
  const key = `${i.guild!.id}:${i.user.id}`;
  const p = pendingProposals.get(key);
  if (!p || p.expires < Date.now()) { pendingProposals.delete(key); return i.reply({ content: "Không có lời cầu hôn nào đang chờ.", ephemeral: true }); }
  const fromUser = await i.client.users.fetch(p.from).catch(() => null);
  await createMarriage({
    guild_id: i.guild!.id,
    user1_id: p.from, user1_name: fromUser?.username ?? p.from,
    user2_id: p.to, user2_name: i.user.username,
    vow: p.vow,
  });
  pendingProposals.delete(key);
  await i.reply({
    embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("💒 Đám cưới!")
      .setDescription(`🎉 <@${p.from}> 💕 <@${p.to}> chính thức nên duyên vợ chồng!\n\n💍 *${p.vow}*`)],
  });
}

export async function cmdReject(i: ChatInputCommandInteraction) {
  const key = `${i.guild!.id}:${i.user.id}`;
  const p = pendingProposals.get(key);
  if (!p) return i.reply({ content: "Không có lời cầu hôn nào.", ephemeral: true });
  pendingProposals.delete(key);
  await i.reply(`💔 <@${i.user.id}> đã từ chối lời cầu hôn của <@${p.from}>.`);
}

export async function cmdDivorce(i: ChatInputCommandInteraction) {
  const m = await getMarriage(i.guild!.id, i.user.id);
  if (!m) return i.reply({ content: "Bạn chưa có gia đình.", ephemeral: true });
  await divorce(m.id);
  const partner = m.user1_id === i.user.id ? m.user2_id : m.user1_id;
  await i.reply(`💔 <@${i.user.id}> và <@${partner}> đã ly hôn. Tạm biệt mối tình đẹp...`);
}

export async function cmdMarriage(i: ChatInputCommandInteraction) {
  const target = i.options.getUser("user") ?? i.user;
  const m = await getMarriage(i.guild!.id, target.id);
  if (!m) return i.reply(`${target.username} đang FA 💔`);
  const partnerId = m.user1_id === target.id ? m.user2_id : m.user1_id;
  const partnerName = m.user1_id === target.id ? m.user2_name : m.user1_name;
  const days = Math.floor((Date.now() - new Date(m.married_at).getTime()) / 86400000);
  await i.reply({
    embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("💕 Hồ sơ hôn nhân")
      .setDescription(`<@${target.id}> 💕 <@${partnerId}> (${partnerName})\n📅 Đã bên nhau **${days}** ngày\n💍 *${m.vow ?? "—"}*`)],
  });
}

export async function cmdMarriages(i: ChatInputCommandInteraction) {
  const list = await listMarriages(i.guild!.id, 15);
  if (!list.length) return i.reply("Server chưa có ai kết hôn.");
  await i.reply({
    embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("💕 Các cặp đôi trong server")
      .setDescription(list.map((m, idx) => `**${idx + 1}.** ${m.user1_name} 💕 ${m.user2_name}`).join("\n"))],
  });
}

// === Confession (Câu hỏi / Tỏ tình ẩn danh) ===
export async function cmdConfess(i: ChatInputCommandInteraction) {
  const cfg = await getConfig(i.guild!.id);
  if (!cfg?.confession_channel_id) return i.reply({ content: "❌ Admin chưa cài kênh confession trong dashboard.", ephemeral: true });
  const ch = await i.guild!.channels.fetch(cfg.confession_channel_id).catch(() => null);
  if (!ch || ch.type !== ChannelType.GuildText) return i.reply({ content: "Kênh confession không hợp lệ.", ephemeral: true });
  const content = i.options.getString("message", true);
  const target = i.options.getUser("to");

  const e = new EmbedBuilder().setColor(0xec4899).setTitle("💌 Confession ẩn danh")
    .setDescription(content)
    .setFooter({ text: target ? `Gửi đến ${target.username}` : "Một ai đó muốn giấu tên..." })
    .setTimestamp();
  const msg = await (ch as TextChannel).send({ content: target ? `<@${target.id}>` : undefined, embeds: [e] });
  await saveConfession({
    guild_id: i.guild!.id, author_id: i.user.id, author_name: i.user.username,
    target_id: target?.id, target_name: target?.username, content, posted_message_id: msg.id,
  });
  await i.reply({ content: "✅ Confession đã được gửi (ẩn danh).", ephemeral: true });
}

// === AFK ===
export async function cmdAfk(i: ChatInputCommandInteraction) {
  const reason = i.options.getString("reason") ?? "AFK";
  await setAfk(i.guild!.id, i.user.id, reason);
  await i.reply(`💤 Đã đặt AFK: **${reason}**. Sẽ tự huỷ khi bạn nhắn lại.`);
}
export { getAfk, clearAfk };

// === Reminder ===
export async function cmdRemind(i: ChatInputCommandInteraction) {
  const minutes = i.options.getInteger("minutes", true);
  const message = i.options.getString("message", true);
  if (minutes < 1 || minutes > 10080) return i.reply({ content: "Thời gian từ 1 phút đến 7 ngày.", ephemeral: true });
  const at = new Date(Date.now() + minutes * 60_000).toISOString();
  await addReminder({ guild_id: i.guild!.id, user_id: i.user.id, channel_id: i.channelId, message, remind_at: at });
  await i.reply(`⏰ OK, sẽ nhắc bạn sau **${minutes}** phút.`);
}

// === Poll ===
export async function cmdPoll(i: ChatInputCommandInteraction) {
  const question = i.options.getString("question", true);
  const optionsStr = i.options.getString("options", true);
  const opts = optionsStr.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 10);
  if (opts.length < 2) return i.reply({ content: "Cần ít nhất 2 lựa chọn (cách nhau bằng `|`).", ephemeral: true });
  const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
  const e = new EmbedBuilder().setColor(0x5865f2).setTitle(`📊 ${question}`)
    .setDescription(opts.map((o, idx) => `${emojis[idx]} ${o}`).join("\n"))
    .setFooter({ text: `Bởi ${i.user.username}` });
  const reply = await i.reply({ embeds: [e], fetchReply: true });
  for (let idx = 0; idx < opts.length; idx++) {
    await reply.react(emojis[idx]).catch(() => null);
  }
}