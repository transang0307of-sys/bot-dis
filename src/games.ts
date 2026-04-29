import { EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";

const TRIVIA = [
  { q: "Thủ đô của Việt Nam là gì?", a: ["hà nội", "ha noi", "hanoi"] },
  { q: "1 + 1 = ?", a: ["2", "hai"] },
  { q: "Hành tinh nào gần Mặt Trời nhất?", a: ["sao thuỷ", "sao thuy", "mercury"] },
  { q: "Ngôn ngữ lập trình nào có biểu tượng con tắc kè hoa?", a: ["javascript", "js"] },
  { q: "Discord được phát hành năm nào?", a: ["2015"] },
  { q: "Màu chính của Discord (blurple) có hex là?", a: ["#5865f2", "5865f2"] },
  { q: "Ai là người sáng lập Microsoft?", a: ["bill gates"] },
  { q: "Đại dương lớn nhất thế giới?", a: ["thái bình dương", "thai binh duong", "pacific"] },
];

const EIGHTBALL = [
  "Chắc chắn rồi.", "Có lẽ vậy.", "Không chắc lắm.", "Hỏi lại sau nhé.",
  "Không bao giờ.", "Có thể.", "Tôi nghĩ là có.", "Tôi nghĩ là không.",
  "Đừng mơ.", "100% chắc chắn!", "Hên xui thôi.",
];

export async function cmdCoinflip(i: ChatInputCommandInteraction) {
  const r = Math.random() < 0.5 ? "🪙 **Heads**" : "🪙 **Tails**";
  await i.reply(r);
}

export async function cmdDice(i: ChatInputCommandInteraction) {
  await i.reply(`🎲 Bạn tung ra **${1 + Math.floor(Math.random() * 6)}**`);
}

export async function cmd8ball(i: ChatInputCommandInteraction) {
  const q = i.options.getString("question", true);
  const a = EIGHTBALL[Math.floor(Math.random() * EIGHTBALL.length)];
  const e = new EmbedBuilder().setColor(0x5865f2).setTitle("🎱 Magic 8-Ball")
    .addFields({ name: "Câu hỏi", value: q }, { name: "Trả lời", value: a });
  await i.reply({ embeds: [e] });
}

export async function cmdRps(i: ChatInputCommandInteraction) {
  const choice = i.options.getString("choice", true);
  const opts = ["rock", "paper", "scissors"] as const;
  const bot = opts[Math.floor(Math.random() * 3)];
  const beats: Record<string, string> = { rock: "scissors", paper: "rock", scissors: "paper" };
  const result = bot === choice ? "🤝 Hoà!" : beats[choice] === bot ? "🎉 Bạn thắng!" : "😢 Bạn thua.";
  await i.reply(`Bạn: **${choice}** vs Bot: **${bot}** → ${result}`);
}

export async function cmdGuess(i: ChatInputCommandInteraction) {
  const guess = i.options.getInteger("number", true);
  const target = 1 + Math.floor(Math.random() * 10);
  await i.reply(guess === target ? `✨ Đúng rồi! Số là **${target}**` : `❌ Sai! Số là **${target}**`);
}

export async function cmdTrivia(i: ChatInputCommandInteraction) {
  const t = TRIVIA[Math.floor(Math.random() * TRIVIA.length)];
  await i.reply({ content: `❓ ${t.q}\n*(Trả lời trong 30s)*` });

  const channel = i.channel;
  if (!channel || !("createMessageCollector" in channel)) return;
  const collector = (channel as unknown as { createMessageCollector: (opts: { time: number; max: number }) => { on: (e: string, cb: (m: { author: { bot: boolean; id: string }; content: string; reply: (s: string) => unknown }) => void) => void } })
    .createMessageCollector({ time: 30_000, max: 5 });

  let answered = false;
  collector.on("collect", (m) => {
    if (answered || m.author.bot) return;
    if (t.a.some((ans) => m.content.toLowerCase().trim() === ans)) {
      answered = true;
      m.reply(`✅ Đúng rồi <@${m.author.id}>! Đáp án: **${t.a[0]}**`);
    }
  });
}