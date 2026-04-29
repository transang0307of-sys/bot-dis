import { EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import { getEconomy, updateEconomy, logTx, getConfig } from "./db.js";

async function ensureEconomy(i: ChatInputCommandInteraction) {
  const cfg = await getConfig(i.guild!.id);
  if (!cfg?.economy_enabled) {
    await i.reply({ content: "❌ Economy chưa được bật. Vào dashboard bật trước.", ephemeral: true });
    return null;
  }
  return cfg;
}

function dice() { return 1 + Math.floor(Math.random() * 6); }

// === Tài Xỉu ===
export async function cmdTaiXiu(i: ChatInputCommandInteraction) {
  const cfg = await ensureEconomy(i); if (!cfg) return;
  const choice = i.options.getString("choice", true); // tai | xiu
  const bet = i.options.getInteger("bet", true);
  if (bet < 10) return i.reply({ content: "Cược tối thiểu 10.", ephemeral: true });
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (eco.balance < bet) return i.reply({ content: "💸 Không đủ tiền.", ephemeral: true });

  const d = [dice(), dice(), dice()];
  const sum = d[0] + d[1] + d[2];
  // Triple = nhà cái thắng
  const triple = d[0] === d[1] && d[1] === d[2];
  const result = triple ? "triple" : sum >= 11 ? "tai" : "xiu";
  const win = !triple && result === choice;
  const payout = win ? bet : -bet;
  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance + payout });
  await logTx({ guild_id: i.guild!.id, user_id: i.user.id, game: "taixiu", bet, choice, result, payout });

  const cur = cfg.economy_currency_name ?? "coins";
  const e = new EmbedBuilder()
    .setTitle("🎲 Tài Xỉu")
    .setColor(win ? 0x22c55e : 0xef4444)
    .setDescription(`Xúc xắc: 🎲 **${d[0]} - ${d[1]} - ${d[2]}** = **${sum}**\n→ Kết quả: **${result.toUpperCase()}**`)
    .addFields(
      { name: "Cược", value: `${bet} ${cur} (${choice.toUpperCase()})`, inline: true },
      { name: win ? "🎉 Thắng" : "💀 Thua", value: `${win ? "+" : ""}${payout} ${cur}`, inline: true },
      { name: "Số dư", value: `${eco.balance + payout} ${cur}`, inline: true },
    );
  await i.reply({ embeds: [e] });
}

// === Bầu Cua ===
const BAUCUA = ["bau", "cua", "tom", "ca", "ga", "nai"] as const;
const BAUCUA_EMOJI: Record<string, string> = { bau: "🍐", cua: "🦀", tom: "🦐", ca: "🐟", ga: "🐓", nai: "🦌" };
export async function cmdBauCua(i: ChatInputCommandInteraction) {
  const cfg = await ensureEconomy(i); if (!cfg) return;
  const choice = i.options.getString("choice", true);
  const bet = i.options.getInteger("bet", true);
  if (bet < 10) return i.reply({ content: "Cược tối thiểu 10.", ephemeral: true });
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (eco.balance < bet) return i.reply({ content: "💸 Không đủ tiền.", ephemeral: true });

  const rolls = [BAUCUA[Math.floor(Math.random() * 6)], BAUCUA[Math.floor(Math.random() * 6)], BAUCUA[Math.floor(Math.random() * 6)]];
  const matches = rolls.filter((r) => r === choice).length;
  const payout = matches > 0 ? bet * matches : -bet;
  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance + payout });
  await logTx({ guild_id: i.guild!.id, user_id: i.user.id, game: "baucua", bet, choice, result: rolls.join(","), payout });

  const cur = cfg.economy_currency_name ?? "coins";
  const e = new EmbedBuilder().setTitle("🎴 Bầu Cua")
    .setColor(matches > 0 ? 0x22c55e : 0xef4444)
    .setDescription(`Kết quả: ${rolls.map((r) => BAUCUA_EMOJI[r]).join("  ")}\nBạn chọn: ${BAUCUA_EMOJI[choice]} **${choice.toUpperCase()}** — trúng **${matches}** lần`)
    .addFields({ name: matches > 0 ? "🎉 Thắng" : "💀 Thua", value: `${payout > 0 ? "+" : ""}${payout} ${cur}` });
  await i.reply({ embeds: [e] });
}

// === Slot ===
const SLOT_SYMBOLS = ["🍒", "🍋", "🍇", "🔔", "💎", "7️⃣"];
export async function cmdSlot(i: ChatInputCommandInteraction) {
  const cfg = await ensureEconomy(i); if (!cfg) return;
  const bet = i.options.getInteger("bet", true);
  if (bet < 10) return i.reply({ content: "Cược tối thiểu 10.", ephemeral: true });
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (eco.balance < bet) return i.reply({ content: "💸 Không đủ tiền.", ephemeral: true });

  const r = [0, 1, 2].map(() => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)]);
  let mult = 0;
  if (r[0] === r[1] && r[1] === r[2]) mult = r[0] === "7️⃣" ? 10 : r[0] === "💎" ? 5 : 3;
  else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) mult = 1;
  const payout = mult > 0 ? bet * mult : -bet;
  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance + payout });
  await logTx({ guild_id: i.guild!.id, user_id: i.user.id, game: "slot", bet, result: r.join(""), payout });

  const cur = cfg.economy_currency_name ?? "coins";
  await i.reply({
    embeds: [new EmbedBuilder().setTitle("🎰 Slot Machine").setColor(mult > 0 ? 0x22c55e : 0xef4444)
      .setDescription(`┃ ${r[0]} ┃ ${r[1]} ┃ ${r[2]} ┃\n${mult > 0 ? `🎉 x${mult} payout!` : "💀 Thua!"} (${payout > 0 ? "+" : ""}${payout} ${cur})`)],
  });
}

// === Blackjack (simplified, single-round vs dealer) ===
function drawCard() { return Math.min(11, 1 + Math.floor(Math.random() * 13)); } // J/Q/K = 10 (capped)
function handTotal(cards: number[]) {
  let total = cards.reduce((a, b) => a + b, 0);
  let aces = cards.filter((c) => c === 11).length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}
export async function cmdBlackjack(i: ChatInputCommandInteraction) {
  const cfg = await ensureEconomy(i); if (!cfg) return;
  const bet = i.options.getInteger("bet", true);
  if (bet < 10) return i.reply({ content: "Cược tối thiểu 10.", ephemeral: true });
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (eco.balance < bet) return i.reply({ content: "💸 Không đủ tiền.", ephemeral: true });

  const player = [drawCard(), drawCard()];
  const dealer = [drawCard(), drawCard()];
  // Auto-stand on 17+
  while (handTotal(player) < 17) player.push(drawCard());
  while (handTotal(dealer) < 17) dealer.push(drawCard());

  const pT = handTotal(player), dT = handTotal(dealer);
  let payout = 0; let outcome = "";
  if (pT > 21) { payout = -bet; outcome = "💀 Bạn quắc (>21)"; }
  else if (dT > 21 || pT > dT) { payout = bet; outcome = "🎉 Bạn thắng!"; }
  else if (pT === dT) { payout = 0; outcome = "🤝 Hoà"; }
  else { payout = -bet; outcome = "💀 Bạn thua"; }

  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance + payout });
  await logTx({ guild_id: i.guild!.id, user_id: i.user.id, game: "blackjack", bet, result: `${pT}vs${dT}`, payout });

  const cur = cfg.economy_currency_name ?? "coins";
  await i.reply({
    embeds: [new EmbedBuilder().setTitle("♠️ Blackjack").setColor(payout > 0 ? 0x22c55e : payout < 0 ? 0xef4444 : 0xfbbf24)
      .addFields(
        { name: "Bạn", value: `[${player.join(", ")}] = **${pT}**`, inline: true },
        { name: "Dealer", value: `[${dealer.join(", ")}] = **${dT}**`, inline: true },
        { name: outcome, value: `${payout > 0 ? "+" : ""}${payout} ${cur}` },
      )],
  });
}

// === Rob (steal from another user) ===
export async function cmdRob(i: ChatInputCommandInteraction) {
  const cfg = await ensureEconomy(i); if (!cfg) return;
  const target = i.options.getUser("user", true);
  if (target.bot || target.id === i.user.id) return i.reply({ content: "❌ Không thể.", ephemeral: true });
  const them = await getEconomy(i.guild!.id, target.id);
  if (them.balance < 50) return i.reply({ content: "Mục tiêu nghèo quá, không có gì để cướp.", ephemeral: true });
  const me = await getEconomy(i.guild!.id, i.user.id);
  // 40% success
  if (Math.random() < 0.4) {
    const stolen = Math.floor(them.balance * (0.1 + Math.random() * 0.2));
    await updateEconomy(i.guild!.id, i.user.id, { balance: me.balance + stolen });
    await updateEconomy(i.guild!.id, target.id, { balance: them.balance - stolen });
    await i.reply(`🦹 Bạn cướp **${stolen}** ${cfg.economy_currency_name ?? "coins"} của ${target.username}!`);
  } else {
    const fine = Math.min(me.balance, 100);
    await updateEconomy(i.guild!.id, i.user.id, { balance: me.balance - fine });
    await i.reply(`🚓 Bị bắt! Phạt **${fine}** ${cfg.economy_currency_name ?? "coins"}.`);
  }
}

// === Deposit / Withdraw ===
export async function cmdDeposit(i: ChatInputCommandInteraction) {
  const amt = i.options.getInteger("amount", true);
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (amt > eco.balance) return i.reply({ content: "Không đủ tiền.", ephemeral: true });
  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance - amt, bank: eco.bank + amt });
  await i.reply(`🏦 Đã gửi **${amt}** vào bank. (Bank: ${eco.bank + amt})`);
}
export async function cmdWithdraw(i: ChatInputCommandInteraction) {
  const amt = i.options.getInteger("amount", true);
  const eco = await getEconomy(i.guild!.id, i.user.id);
  if (amt > eco.bank) return i.reply({ content: "Không đủ trong bank.", ephemeral: true });
  await updateEconomy(i.guild!.id, i.user.id, { balance: eco.balance + amt, bank: eco.bank - amt });
  await i.reply(`💳 Đã rút **${amt}** từ bank. (Ví: ${eco.balance + amt})`);
}