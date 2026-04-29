import { Client, type ChatInputCommandInteraction } from "discord.js";
import { SUPPORT_GUILD_ID, SUPPORT_INVITE } from "./constants.js";

/**
 * Yêu cầu owner của server (nơi user đang dùng lệnh) phải có mặt trong
 * server hỗ trợ trước khi cho phép sử dụng bất kỳ lệnh nào.
 *
 * Trả về `true` nếu được phép tiếp tục, `false` nếu đã reply yêu cầu join.
 */
const cache = new Map<string, { ok: boolean; ts: number }>();
const TTL = 60_000;

// Lệnh public không bị chặn (giúp owner biết phải làm gì)
const PUBLIC_COMMANDS = new Set(["ping", "help", "invite", "support", "botinfo"]);

export async function ensureSupportJoined(
  client: Client,
  interaction: ChatInputCommandInteraction,
): Promise<boolean> {
  if (!interaction.guild) return true;
  if (PUBLIC_COMMANDS.has(interaction.commandName)) return true;

  const ownerId = interaction.guild.ownerId;
  const cacheKey = ownerId;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < TTL) {
    if (hit.ok) return true;
  } else {
    let ok = false;
    try {
      const support = await client.guilds.fetch(SUPPORT_GUILD_ID).catch(() => null);
      if (support) {
        const member = await support.members.fetch(ownerId).catch(() => null);
        ok = !!member;
      } else {
        // Bot chưa ở server hỗ trợ → cho qua để không khoá nhầm.
        ok = true;
      }
    } catch {
      ok = true;
    }
    cache.set(cacheKey, { ok, ts: Date.now() });
    if (ok) return true;
  }

  await interaction
    .reply({
      content:
        `🔒 **Khoá lệnh** — Owner server (<@${ownerId}>) chưa tham gia **server hỗ trợ AECRBRAVES**.\n\n` +
        `👉 Vào ngay: ${SUPPORT_INVITE}\n` +
        `Sau khi join, vui lòng đợi ~1 phút rồi thử lại nhé!`,
      ephemeral: true,
    })
    .catch(() => null);
  return false;
}

export function clearSupportCache() {
  cache.clear();
}
