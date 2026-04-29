import { EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import { BRAND_COLOR } from "./constants.js";

const COMPLIMENTS = [
  "Hôm nay trông bạn đẹp lung linh ✨",
  "Bạn là một con người tuyệt vời 💖",
  "Vibe của bạn xịn vãi nồi 😎",
  "Server này có bạn là vui hẳn 🥰",
  "Bạn xứng đáng được yêu thương 💝",
];
const ROASTS = [
  "Bạn như cái wifi nhà mình — yếu mà còn hay rớt 📶",
  "Bạn nhanh như Internet 56k vậy 🐌",
  "Brain.exe của bạn đang loading... mãi mãi 💀",
  "Bạn tỏa sáng như cái tủ lạnh — chỉ khi mở ra 🔦",
];
const QUOTES = [
  "Đời rất ngắn, đừng lãng phí cho drama 💭",
  "Hôm nay không chill thì khi nào? 🍃",
  "Code thì pass, người thì fail. 🥲",
  "Đôi khi 'enter' không nhả ra kết quả mong muốn. 💻",
];
const SHIPS = [
  "Cặp đôi vàng trong làng đi đường quyền 💞",
  "Endgame được chưa? 💍",
  "Mất tiền tỷ không bằng mất bạn đời 🥲",
  "Định mệnh 100% — đừng cãi lời ông trời 🌌",
  "Hơi ép nha... nhưng vẫn được 60% 😂",
];

export async function cmdSay(i: ChatInputCommandInteraction) {
  const text = i.options.getString("text", true);
  await i.reply({ content: "✅", ephemeral: true });
  await i.channel?.send(text).catch(() => null);
}
export async function cmdEmbed(i: ChatInputCommandInteraction) {
  const title = i.options.getString("title", true);
  const desc = i.options.getString("description") ?? "";
  const color = i.options.getString("color") ?? "#5865f2";
  await i.channel?.send({ embeds: [new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color as `#${string}`)] }).catch(() => null);
  await i.reply({ content: "✅ Đã gửi.", ephemeral: true });
}
export async function cmdReverse(i: ChatInputCommandInteraction) {
  await i.reply(i.options.getString("text", true).split("").reverse().join(""));
}
export async function cmdMock(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true);
  await i.reply(t.split("").map((c, idx) => idx % 2 ? c.toUpperCase() : c.toLowerCase()).join(""));
}
export async function cmdClap(i: ChatInputCommandInteraction) {
  await i.reply(i.options.getString("text", true).split(/\s+/).join(" 👏 "));
}
export async function cmdAscii(i: ChatInputCommandInteraction) {
  const t = i.options.getString("text", true).slice(0, 20);
  await i.reply("```\n" + t.split("").join(" ").toUpperCase() + "\n```");
}
export async function cmdEmojify(i: ChatInputCommandInteraction) {
  const map: Record<string, string> = { a: "🅰️", b: "🅱️", c: "©️", o: "⭕", s: "💲", "?": "❓", "!": "❗" };
  const t = i.options.getString("text", true).toLowerCase();
  await i.reply(t.split("").map((c) => map[c] ?? (/[a-z]/.test(c) ? `:regional_indicator_${c}:` : c)).join(""));
}
export async function cmdRoll(i: ChatInputCommandInteraction) {
  const max = i.options.getInteger("max") ?? 100;
  await i.reply(`🎲 Bạn roll: **${1 + Math.floor(Math.random() * max)}** (1-${max})`);
}
export async function cmdChoose(i: ChatInputCommandInteraction) {
  const opts = i.options.getString("options", true).split("|").map((s) => s.trim()).filter(Boolean);
  if (opts.length < 2) return i.reply({ content: "Cần ít nhất 2 lựa chọn.", ephemeral: true });
  await i.reply(`🤔 Mình chọn: **${opts[Math.floor(Math.random() * opts.length)]}**`);
}
export async function cmdCompliment(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`💖 ${u}, ${COMPLIMENTS[Math.floor(Math.random() * COMPLIMENTS.length)]}`);
}
export async function cmdRoast(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`🔥 ${u}, ${ROASTS[Math.floor(Math.random() * ROASTS.length)]}`);
}
export async function cmdQuote(i: ChatInputCommandInteraction) {
  await i.reply(`💭 *${QUOTES[Math.floor(Math.random() * QUOTES.length)]}*`);
}
export async function cmdShip(i: ChatInputCommandInteraction) {
  const a = i.options.getUser("user1", true);
  const b = i.options.getUser("user2", true);
  const score = Math.floor(Math.random() * 101);
  await i.reply({ embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("💘 Ship Calculator")
    .setDescription(`**${a.username}** 💕 **${b.username}**\n\n💖 **${score}%** — ${SHIPS[Math.floor(score / 25)]}`)] });
}
export async function cmdGay(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`🌈 ${u.username} **${Math.floor(Math.random() * 101)}%** gay! (cho vui thôi nha 🥰)`);
}
export async function cmdIq(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  await i.reply(`🧠 IQ của ${u.username}: **${Math.floor(Math.random() * 200)}**`);
}
export async function cmdPp(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user") ?? i.user;
  const len = Math.floor(Math.random() * 13);
  await i.reply(`📏 ${u.username}: 8${"=".repeat(len)}D`);
}
export async function cmdHack(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`🔓 Đang hack ${u.username}...\n\`\`\`\n[####------] 40%\nIP: 192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}\nPassword: hunter${Math.floor(Math.random() * 10000)}\n\`\`\`\n😂 Đùa thôi! Lệnh này chỉ để vui.`);
}
export async function cmdF(i: ChatInputCommandInteraction) {
  const reason = i.options.getString("reason") ?? "tất cả mọi thứ";
  await i.reply(`🇫 Press F to pay respects cho **${reason}**.`);
}
export async function cmdHug(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`🤗 ${i.user} ôm ${u} thật chặt!`);
}
export async function cmdSlap(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`👋 ${i.user} tát ${u} lệch mặt!`);
}
export async function cmdKiss(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`😘 ${i.user} hôn ${u} một cái thật ngọt 💋`);
}
export async function cmdPat(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`🫳 ${i.user} xoa đầu ${u} an ủi ✨`);
}
export async function cmdBonk(i: ChatInputCommandInteraction) {
  const u = i.options.getUser("user", true);
  await i.reply(`🔨 ${i.user} BONK ${u} đi vô horny jail!`);
}

const CATS = [
  "https://cataas.com/cat?type=square",
  "https://cdn2.thecatapi.com/images/MTY3ODIyMQ.jpg",
];
export async function cmdCat(i: ChatInputCommandInteraction) {
  await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(CATS[Math.floor(Math.random() * CATS.length)])] });
}
export async function cmdDog(i: ChatInputCommandInteraction) {
  try {
    const r = await fetch("https://dog.ceo/api/breeds/image/random").then((x) => x.json());
    await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setImage(r.message)] });
  } catch {
    await i.reply("🐶 Không tải được ảnh chó.");
  }
}
export async function cmdMeme(i: ChatInputCommandInteraction) {
  try {
    const r = await fetch("https://meme-api.com/gimme").then((x) => x.json());
    await i.reply({ embeds: [new EmbedBuilder().setColor(BRAND_COLOR).setTitle(r.title).setImage(r.url).setURL(r.postLink)] });
  } catch {
    await i.reply("Không tải được meme.");
  }
}
