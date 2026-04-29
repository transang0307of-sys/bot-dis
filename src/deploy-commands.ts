import "dotenv/config";
import { REST, Routes, SlashCommandBuilder } from "discord.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN!;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID!;
const DEV_GUILD_IDS = (process.env.DEV_GUILD_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

if (!TOKEN || !CLIENT_ID) {
  console.error("DISCORD_BOT_TOKEN and DISCORD_CLIENT_ID required.");
  process.exit(1);
}

const commands = [
  // Info
  new SlashCommandBuilder().setName("ping").setDescription("Check bot latency"),
  new SlashCommandBuilder().setName("help").setDescription("Show help"),
  new SlashCommandBuilder().setName("serverinfo").setDescription("Server stats"),
  new SlashCommandBuilder().setName("userinfo").setDescription("Show info about a user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder().setName("avatar").setDescription("Show user's avatar")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder().setName("invite").setDescription("Get bot invite link"),

  // Moderation
  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Ban a member")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Reason")),
  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kick a member")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Reason")),
  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Timeout a member")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addIntegerOption((o) => o.setName("minutes").setDescription("Duration (minutes)").setMinValue(1).setMaxValue(40320))
    .addStringOption((o) => o.setName("reason").setDescription("Reason")),
  new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Remove timeout")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a member")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Reason").setRequired(true)),
  new SlashCommandBuilder().setName("warnings").setDescription("List warnings of a user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Delete N messages")
    .addIntegerOption((o) => o.setName("amount").setDescription("How many (1-100)").setRequired(true).setMinValue(1).setMaxValue(100)),
  new SlashCommandBuilder().setName("lockdown").setDescription("Lock current channel (deny send)"),
  new SlashCommandBuilder().setName("unlock").setDescription("Unlock current channel"),
  new SlashCommandBuilder().setName("slowmode").setDescription("Set channel slowmode (seconds)")
    .addIntegerOption((o) => o.setName("seconds").setDescription("0-21600").setRequired(true).setMinValue(0).setMaxValue(21600)),

  // Anti-nuke trusted
  new SlashCommandBuilder().setName("trust").setDescription("Add a user to anti-nuke whitelist")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("untrust").setDescription("Remove a user from anti-nuke whitelist")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),

  // Leveling
  new SlashCommandBuilder().setName("rank").setDescription("Show your level / XP")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder().setName("leaderboard").setDescription("Top 10 members by XP"),

  // Economy
  new SlashCommandBuilder().setName("balance").setDescription("Show your balance")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder().setName("daily").setDescription("Claim your daily reward"),
  new SlashCommandBuilder().setName("work").setDescription("Work to earn coins"),
  new SlashCommandBuilder().setName("pay").setDescription("Send coins to another user")
    .addUserOption((o) => o.setName("user").setDescription("Recipient").setRequired(true))
    .addIntegerOption((o) => o.setName("amount").setDescription("Amount").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("rich").setDescription("Top 10 richest members"),

  // Mini-games
  new SlashCommandBuilder().setName("coinflip").setDescription("Flip a coin"),
  new SlashCommandBuilder().setName("dice").setDescription("Roll a dice"),
  new SlashCommandBuilder().setName("8ball").setDescription("Ask the magic 8-ball")
    .addStringOption((o) => o.setName("question").setDescription("Your question").setRequired(true)),
  new SlashCommandBuilder().setName("rps").setDescription("Rock paper scissors")
    .addStringOption((o) => o.setName("choice").setDescription("rock | paper | scissors").setRequired(true)
      .addChoices({ name: "rock", value: "rock" }, { name: "paper", value: "paper" }, { name: "scissors", value: "scissors" })),
  new SlashCommandBuilder().setName("guess").setDescription("Guess a number 1-10")
    .addIntegerOption((o) => o.setName("number").setDescription("1-10").setRequired(true).setMinValue(1).setMaxValue(10)),
  new SlashCommandBuilder().setName("trivia").setDescription("Random trivia question"),

  // === Casino / Cá cược ===
  new SlashCommandBuilder().setName("tx").setDescription("Tài Xỉu — cá cược 3 viên xúc xắc")
    .addStringOption((o) => o.setName("choice").setDescription("Chọn Tài hay Xỉu").setRequired(true)
      .addChoices({ name: "Tài (>=11)", value: "tai" }, { name: "Xỉu (<11)", value: "xiu" }))
    .addIntegerOption((o) => o.setName("bet").setDescription("Số tiền cược").setRequired(true).setMinValue(10)),
  new SlashCommandBuilder().setName("baucua").setDescription("Bầu Cua Tôm Cá")
    .addStringOption((o) => o.setName("choice").setDescription("Chọn 1 con").setRequired(true)
      .addChoices(
        { name: "🍐 Bầu", value: "bau" }, { name: "🦀 Cua", value: "cua" }, { name: "🦐 Tôm", value: "tom" },
        { name: "🐟 Cá", value: "ca" }, { name: "🐓 Gà", value: "ga" }, { name: "🦌 Nai", value: "nai" },
      ))
    .addIntegerOption((o) => o.setName("bet").setDescription("Số tiền cược").setRequired(true).setMinValue(10)),
  new SlashCommandBuilder().setName("slot").setDescription("Slot machine 🎰")
    .addIntegerOption((o) => o.setName("bet").setDescription("Số tiền cược").setRequired(true).setMinValue(10)),
  new SlashCommandBuilder().setName("blackjack").setDescription("Chơi Blackjack với dealer")
    .addIntegerOption((o) => o.setName("bet").setDescription("Số tiền cược").setRequired(true).setMinValue(10)),
  new SlashCommandBuilder().setName("rob").setDescription("Cướp tiền của 1 user (40% thành công)")
    .addUserOption((o) => o.setName("user").setDescription("Mục tiêu").setRequired(true)),
  new SlashCommandBuilder().setName("deposit").setDescription("Gửi tiền vào ngân hàng")
    .addIntegerOption((o) => o.setName("amount").setDescription("Số tiền").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("withdraw").setDescription("Rút tiền từ ngân hàng")
    .addIntegerOption((o) => o.setName("amount").setDescription("Số tiền").setRequired(true).setMinValue(1)),

  // === Marriage ===
  new SlashCommandBuilder().setName("marry").setDescription("Cầu hôn 1 thành viên 💍")
    .addUserOption((o) => o.setName("user").setDescription("Người ấy").setRequired(true))
    .addStringOption((o) => o.setName("vow").setDescription("Lời thề")),
  new SlashCommandBuilder().setName("accept").setDescription("Chấp nhận lời cầu hôn"),
  new SlashCommandBuilder().setName("reject").setDescription("Từ chối lời cầu hôn"),
  new SlashCommandBuilder().setName("divorce").setDescription("Ly hôn 💔"),
  new SlashCommandBuilder().setName("marriage").setDescription("Xem hồ sơ hôn nhân")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder().setName("marriages").setDescription("Danh sách các cặp đôi trong server"),

  // === Confession / Câu hỏi ẩn danh ===
  new SlashCommandBuilder().setName("confess").setDescription("Gửi confession ẩn danh 💌")
    .addStringOption((o) => o.setName("message").setDescription("Nội dung").setRequired(true))
    .addUserOption((o) => o.setName("to").setDescription("Gửi đến ai (tuỳ chọn)").setRequired(false)),

  // === Utility ===
  new SlashCommandBuilder().setName("afk").setDescription("Đặt AFK")
    .addStringOption((o) => o.setName("reason").setDescription("Lý do").setRequired(false)),
  new SlashCommandBuilder().setName("remind").setDescription("Nhắc nhở sau X phút")
    .addIntegerOption((o) => o.setName("minutes").setDescription("Số phút").setRequired(true).setMinValue(1).setMaxValue(10080))
    .addStringOption((o) => o.setName("message").setDescription("Nội dung nhắc").setRequired(true)),
  new SlashCommandBuilder().setName("poll").setDescription("Tạo poll nhanh")
    .addStringOption((o) => o.setName("question").setDescription("Câu hỏi").setRequired(true))
    .addStringOption((o) => o.setName("options").setDescription("Các lựa chọn cách nhau bằng |").setRequired(true)),

  // === Security extras ===
  new SlashCommandBuilder().setName("raidmode").setDescription("Bật/tắt raid mode (chặn account mới)")
    .addStringOption((o) => o.setName("state").setDescription("on / off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("lockall").setDescription("Khoá toàn bộ kênh text trong server"),
  new SlashCommandBuilder().setName("unlockall").setDescription("Mở khoá toàn bộ kênh text trong server"),

  new SlashCommandBuilder().setName("reload").setDescription("Reload config from dashboard"),

  // === MOD EXTRA ===
  new SlashCommandBuilder().setName("softban").setDescription("Softban (ban + unban để xoá tin 24h)")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Lý do")),
  new SlashCommandBuilder().setName("unban").setDescription("Unban theo ID")
    .addStringOption((o) => o.setName("user_id").setDescription("Discord User ID").setRequired(true)),
  new SlashCommandBuilder().setName("banlist").setDescription("Xem danh sách user bị ban"),
  new SlashCommandBuilder().setName("massban").setDescription("Ban hàng loạt theo danh sách ID")
    .addStringOption((o) => o.setName("ids").setDescription("ID cách nhau bằng dấu phẩy/khoảng trắng").setRequired(true)),
  new SlashCommandBuilder().setName("nickname").setDescription("Đổi nickname")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("nickname").setDescription("Nickname mới (để trống = reset)")),
  new SlashCommandBuilder().setName("resetnick").setDescription("Reset nickname")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("purgeuser").setDescription("Xoá tin của 1 user trong 100 tin gần nhất")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addIntegerOption((o) => o.setName("amount").setDescription("Số lượng (mặc định 50)").setMinValue(1).setMaxValue(100)),
  new SlashCommandBuilder().setName("purgebots").setDescription("Xoá tất cả tin của bot trong 100 tin gần nhất"),
  new SlashCommandBuilder().setName("purgelinks").setDescription("Xoá tất cả tin có link trong 100 tin gần nhất"),
  new SlashCommandBuilder().setName("warnremove").setDescription("Xoá hết warn của 1 user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("note").setDescription("Lưu ghi chú riêng cho 1 user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("note").setDescription("Ghi chú").setRequired(true)),

  // === ROLES ===
  new SlashCommandBuilder().setName("roleadd").setDescription("Thêm role cho user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("roleremove").setDescription("Gỡ role khỏi user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("roleall").setDescription("Thêm role cho TẤT CẢ member (trừ bot)")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("rolebots").setDescription("Thêm role cho tất cả bot")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("roleinfo").setDescription("Thông tin role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("rolecreate").setDescription("Tạo role mới")
    .addStringOption((o) => o.setName("name").setDescription("Tên").setRequired(true))
    .addStringOption((o) => o.setName("color").setDescription("Hex color #5865f2")),
  new SlashCommandBuilder().setName("roledelete").setDescription("Xoá role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("rolecolor").setDescription("Đổi màu role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true))
    .addStringOption((o) => o.setName("color").setDescription("Hex color").setRequired(true)),
  new SlashCommandBuilder().setName("rolerename").setDescription("Đổi tên role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true))
    .addStringOption((o) => o.setName("name").setDescription("Tên mới").setRequired(true)),
  new SlashCommandBuilder().setName("roles").setDescription("Liệt kê tất cả role"),
  new SlashCommandBuilder().setName("rolemembers").setDescription("Xem member của 1 role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),

  // === CHANNELS ===
  new SlashCommandBuilder().setName("channelcreate").setDescription("Tạo kênh mới")
    .addStringOption((o) => o.setName("name").setDescription("Tên").setRequired(true))
    .addStringOption((o) => o.setName("type").setDescription("text/voice/category")
      .addChoices({ name: "Text", value: "text" }, { name: "Voice", value: "voice" }, { name: "Category", value: "category" })),
  new SlashCommandBuilder().setName("channeldelete").setDescription("Xoá kênh hiện tại hoặc chọn")
    .addChannelOption((o) => o.setName("channel").setDescription("Kênh (mặc định: kênh hiện tại)")),
  new SlashCommandBuilder().setName("channelrename").setDescription("Đổi tên kênh hiện tại")
    .addStringOption((o) => o.setName("name").setDescription("Tên mới").setRequired(true)),
  new SlashCommandBuilder().setName("channeltopic").setDescription("Đổi mô tả kênh")
    .addStringOption((o) => o.setName("topic").setDescription("Mô tả").setRequired(true)),
  new SlashCommandBuilder().setName("channelhide").setDescription("Ẩn kênh khỏi @everyone"),
  new SlashCommandBuilder().setName("channelshow").setDescription("Hiện kênh cho @everyone"),
  new SlashCommandBuilder().setName("channelclone").setDescription("Clone kênh hiện tại"),
  new SlashCommandBuilder().setName("nuke").setDescription("Nuke kênh: clone rồi xoá kênh cũ"),

  // === INFO ===
  new SlashCommandBuilder().setName("support").setDescription("Link server hỗ trợ"),
  new SlashCommandBuilder().setName("botinfo").setDescription("Thông tin bot"),
  new SlashCommandBuilder().setName("membercount").setDescription("Đếm member"),
  new SlashCommandBuilder().setName("rolecount").setDescription("Đếm role"),
  new SlashCommandBuilder().setName("channelcount").setDescription("Đếm kênh"),
  new SlashCommandBuilder().setName("emojis").setDescription("Liệt kê emoji server"),
  new SlashCommandBuilder().setName("stickers").setDescription("Liệt kê sticker server"),
  new SlashCommandBuilder().setName("servericon").setDescription("Xem icon server"),
  new SlashCommandBuilder().setName("serverbanner").setDescription("Xem banner server"),
  new SlashCommandBuilder().setName("userbanner").setDescription("Xem banner user")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("firstmessage").setDescription("Tin nhắn đầu tiên của kênh"),
  new SlashCommandBuilder().setName("snowflake").setDescription("Decode Discord ID")
    .addStringOption((o) => o.setName("id").setDescription("Snowflake ID").setRequired(true)),
  new SlashCommandBuilder().setName("shard").setDescription("Thông tin shard"),
  new SlashCommandBuilder().setName("uptime").setDescription("Bot online bao lâu"),
  new SlashCommandBuilder().setName("invitebot").setDescription("Link mời bot"),

  // === FUN ===
  new SlashCommandBuilder().setName("say").setDescription("Bot nói gì đó")
    .addStringOption((o) => o.setName("text").setDescription("Nội dung").setRequired(true)),
  new SlashCommandBuilder().setName("embed").setDescription("Tạo embed")
    .addStringOption((o) => o.setName("title").setDescription("Tiêu đề").setRequired(true))
    .addStringOption((o) => o.setName("description").setDescription("Mô tả"))
    .addStringOption((o) => o.setName("color").setDescription("Hex color")),
  new SlashCommandBuilder().setName("reverse").setDescription("Đảo ngược chữ")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("mock").setDescription("CHữ MoCk")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("clap").setDescription("Thêm 👏 giữa các từ")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("ascii").setDescription("Chữ ASCII")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("emojify").setDescription("Biến chữ thành emoji")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("roll").setDescription("Roll số ngẫu nhiên")
    .addIntegerOption((o) => o.setName("max").setDescription("Số tối đa (mặc định 100)").setMinValue(2)),
  new SlashCommandBuilder().setName("choose").setDescription("Chọn ngẫu nhiên giữa các lựa chọn")
    .addStringOption((o) => o.setName("options").setDescription("Cách nhau bằng |").setRequired(true)),
  new SlashCommandBuilder().setName("compliment").setDescription("Khen ai đó 💖")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("roast").setDescription("Roast ai đó 🔥")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("quote").setDescription("Câu nói ngẫu nhiên"),
  new SlashCommandBuilder().setName("ship").setDescription("Ship 2 người 💞")
    .addUserOption((o) => o.setName("user1").setDescription("User 1").setRequired(true))
    .addUserOption((o) => o.setName("user2").setDescription("User 2").setRequired(true)),
  new SlashCommandBuilder().setName("gay").setDescription("Đo % gay (cho vui)")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("iq").setDescription("Đo IQ (cho vui)")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("pp").setDescription("Đo... pp (cho vui)")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("hack").setDescription("Giả vờ hack ai đó 😂")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("f").setDescription("Press F to pay respects")
    .addStringOption((o) => o.setName("reason").setDescription("Vì điều gì")),
  new SlashCommandBuilder().setName("hug").setDescription("Ôm ai đó 🤗")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("slap").setDescription("Tát ai đó 👋")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("kiss").setDescription("Hôn ai đó 💋")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("pat").setDescription("Xoa đầu ai đó")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("bonk").setDescription("BONK ai đó vô horny jail")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("cat").setDescription("Ảnh mèo ngẫu nhiên 🐱"),
  new SlashCommandBuilder().setName("dog").setDescription("Ảnh chó ngẫu nhiên 🐶"),
  new SlashCommandBuilder().setName("meme").setDescription("Meme ngẫu nhiên 😂"),

  // === UTILITIES EXTRA ===
  new SlashCommandBuilder().setName("ping2").setDescription("Đo độ trễ chi tiết"),
  new SlashCommandBuilder().setName("serverage").setDescription("Tuổi server"),
  new SlashCommandBuilder().setName("userage").setDescription("Tuổi tài khoản")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("joinedat").setDescription("Ngày user join")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("boosters").setDescription("Danh sách booster"),
  new SlashCommandBuilder().setName("admins").setDescription("Liệt kê admin"),
  new SlashCommandBuilder().setName("botlist").setDescription("Liệt kê bot trong server"),
  new SlashCommandBuilder().setName("online").setDescription("Số thành viên"),
  new SlashCommandBuilder().setName("invites").setDescription("Liệt kê invite"),
  new SlashCommandBuilder().setName("createinvite").setDescription("Tạo invite vĩnh viễn"),
  new SlashCommandBuilder().setName("weather").setDescription("Thời tiết")
    .addStringOption((o) => o.setName("city").setDescription("Thành phố").setRequired(true)),
  new SlashCommandBuilder().setName("translate").setDescription("Dịch ngôn ngữ")
    .addStringOption((o) => o.setName("text").setDescription("Văn bản").setRequired(true))
    .addStringOption((o) => o.setName("to").setDescription("Mã ngôn ngữ (vi/en/ja/ko...)")),
  new SlashCommandBuilder().setName("calc").setDescription("Máy tính")
    .addStringOption((o) => o.setName("expression").setDescription("VD: 1+2*3").setRequired(true)),
  new SlashCommandBuilder().setName("base64").setDescription("Encode/decode base64")
    .addStringOption((o) => o.setName("mode").setDescription("encode/decode").setRequired(true)
      .addChoices({ name: "encode", value: "encode" }, { name: "decode", value: "decode" }))
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("hash").setDescription("MD5 + SHA256")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("qr").setDescription("Tạo QR code")
    .addStringOption((o) => o.setName("text").setDescription("Nội dung").setRequired(true)),
  new SlashCommandBuilder().setName("color").setDescription("Xem màu hex")
    .addStringOption((o) => o.setName("hex").setDescription("VD: 5865f2").setRequired(true)),
  new SlashCommandBuilder().setName("shorten").setDescription("Rút gọn link")
    .addStringOption((o) => o.setName("url").setDescription("URL").setRequired(true)),
  new SlashCommandBuilder().setName("timestamp").setDescription("Timestamp hiện tại"),
  new SlashCommandBuilder().setName("stopwatch").setDescription("Bắt đầu đếm giờ"),
  new SlashCommandBuilder().setName("coin2").setDescription("Tung đồng xu"),
  new SlashCommandBuilder().setName("number").setDescription("Số ngẫu nhiên")
    .addIntegerOption((o) => o.setName("min").setDescription("Min"))
    .addIntegerOption((o) => o.setName("max").setDescription("Max")),
  new SlashCommandBuilder().setName("password").setDescription("Tạo mật khẩu")
    .addIntegerOption((o) => o.setName("length").setDescription("Độ dài (8-64)")),
  new SlashCommandBuilder().setName("reverseserver").setDescription("Tên server đảo ngược"),

  // === VOICE ===
  new SlashCommandBuilder().setName("voicekick").setDescription("Kick user khỏi voice")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("voicemute").setDescription("Mute user trong voice")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("voiceunmute").setDescription("Unmute voice")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("voicedeafen").setDescription("Deafen user")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("voiceundeafen").setDescription("Bỏ deafen")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("voicemove").setDescription("Di chuyển user sang voice khác")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addChannelOption((o) => o.setName("channel").setDescription("Voice channel").setRequired(true)),
  new SlashCommandBuilder().setName("voicedisconnectall").setDescription("Ngắt kết nối tất cả user khỏi voice"),

  // === CONFIG ===
  new SlashCommandBuilder().setName("setprefix").setDescription("Đặt prefix")
    .addStringOption((o) => o.setName("prefix").setDescription("Prefix mới").setRequired(true)),
  new SlashCommandBuilder().setName("setwelcomechannel").setDescription("Đặt kênh welcome")
    .addChannelOption((o) => o.setName("channel").setDescription("Kênh").setRequired(true)),
  new SlashCommandBuilder().setName("setgoodbyechannel").setDescription("Đặt kênh goodbye")
    .addChannelOption((o) => o.setName("channel").setDescription("Kênh").setRequired(true)),
  new SlashCommandBuilder().setName("setlogchannel").setDescription("Đặt kênh mod-log")
    .addChannelOption((o) => o.setName("channel").setDescription("Kênh").setRequired(true)),
  new SlashCommandBuilder().setName("setautorole").setDescription("Đặt auto-role")
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("setconfessionchannel").setDescription("Đặt kênh confession")
    .addChannelOption((o) => o.setName("channel").setDescription("Kênh").setRequired(true)),
  new SlashCommandBuilder().setName("toggleautomod").setDescription("Bật/tắt auto-mod")
    .addStringOption((o) => o.setName("state").setDescription("on/off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("toggleantinuke").setDescription("Bật/tắt anti-nuke")
    .addStringOption((o) => o.setName("state").setDescription("on/off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("toggleantiraid").setDescription("Bật/tắt anti-raid")
    .addStringOption((o) => o.setName("state").setDescription("on/off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("toggleleveling").setDescription("Bật/tắt leveling")
    .addStringOption((o) => o.setName("state").setDescription("on/off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("toggleeconomy").setDescription("Bật/tắt economy")
    .addStringOption((o) => o.setName("state").setDescription("on/off").setRequired(true)
      .addChoices({ name: "on", value: "on" }, { name: "off", value: "off" })),
  new SlashCommandBuilder().setName("viewconfig").setDescription("Xem cấu hình hiện tại"),

  // === GIVEAWAY & POLLS ===
  new SlashCommandBuilder().setName("giveaway").setDescription("Tạo giveaway")
    .addStringOption((o) => o.setName("prize").setDescription("Phần thưởng").setRequired(true))
    .addIntegerOption((o) => o.setName("minutes").setDescription("Thời gian (phút)").setRequired(true).setMinValue(1).setMaxValue(10080))
    .addIntegerOption((o) => o.setName("winners").setDescription("Số người thắng").setMinValue(1)),
  new SlashCommandBuilder().setName("giveawayend").setDescription("Giveaway tự kết thúc theo thời gian"),
  new SlashCommandBuilder().setName("vote").setDescription("Tạo vote yes/no")
    .addStringOption((o) => o.setName("question").setDescription("Câu hỏi").setRequired(true)),
  new SlashCommandBuilder().setName("suggestion").setDescription("Gửi đề xuất")
    .addStringOption((o) => o.setName("suggestion").setDescription("Nội dung").setRequired(true)),

  // === REACTION ROLES ===
  new SlashCommandBuilder().setName("rr-add").setDescription("Thêm reaction role")
    .addStringOption((o) => o.setName("message_id").setDescription("ID tin nhắn").setRequired(true))
    .addStringOption((o) => o.setName("emoji").setDescription("Emoji").setRequired(true))
    .addRoleOption((o) => o.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder().setName("rr-remove").setDescription("Xoá reaction role")
    .addStringOption((o) => o.setName("message_id").setDescription("ID tin nhắn").setRequired(true))
    .addStringOption((o) => o.setName("emoji").setDescription("Emoji").setRequired(true)),
  new SlashCommandBuilder().setName("rr-list").setDescription("Liệt kê reaction roles"),

  // === TICKETS ===
  new SlashCommandBuilder().setName("ticket").setDescription("Mở ticket hỗ trợ")
    .addStringOption((o) => o.setName("subject").setDescription("Chủ đề")),
  new SlashCommandBuilder().setName("ticketclose").setDescription("Đóng ticket hiện tại"),

  // === SERVER STATS ===
  new SlashCommandBuilder().setName("serverstats").setDescription("Thống kê server chi tiết"),
  new SlashCommandBuilder().setName("boostlevel").setDescription("Mức boost của server"),
  new SlashCommandBuilder().setName("inviteleaderboard").setDescription("Top invite"),

  // === PROFILE / FUN EXTRA ===
  new SlashCommandBuilder().setName("profile").setDescription("Hồ sơ bot của user")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("dailyquote").setDescription("Câu nói của ngày"),
  new SlashCommandBuilder().setName("fortune").setDescription("Bói vận may 🔮"),
  new SlashCommandBuilder().setName("magic8").setDescription("Quả cầu ma thuật"),
  new SlashCommandBuilder().setName("rate").setDescription("Chấm điểm 1 thứ")
    .addStringOption((o) => o.setName("thing").setDescription("Thứ để chấm").setRequired(true)),
  new SlashCommandBuilder().setName("wouldyourather").setDescription("Câu hỏi 'bạn sẽ chọn...'"),
  new SlashCommandBuilder().setName("truth").setDescription("Câu hỏi sự thật"),
  new SlashCommandBuilder().setName("dare").setDescription("Thử thách"),
  new SlashCommandBuilder().setName("think").setDescription("% nghĩ về bạn")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("cringe").setDescription("Đo cringe level")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("simp").setDescription("Đo simp level")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("sus").setDescription("Đo sus level")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("choose10").setDescription("Xếp hạng nhiều lựa chọn")
    .addStringOption((o) => o.setName("options").setDescription("Cách nhau bằng |").setRequired(true)),
  new SlashCommandBuilder().setName("binary").setDescription("Text → binary")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("morse").setDescription("Text → morse code")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("piglatin").setDescription("Text → pig latin")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("owo").setDescription("OwO-ify text")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("zalgo").setDescription("Ma quái hoá text")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("caps").setDescription("IN HOA")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("lower").setDescription("chữ thường")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("length").setDescription("Đếm ký tự + từ")
    .addStringOption((o) => o.setName("text").setDescription("Text").setRequired(true)),
  new SlashCommandBuilder().setName("avatar2").setDescription("Avatar user độ phân giải cao")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("banner").setDescription("Banner user")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("selfroles").setDescription("Hướng dẫn self-roles"),
  new SlashCommandBuilder().setName("announce").setDescription("Thông báo chính thức")
    .addStringOption((o) => o.setName("title").setDescription("Tiêu đề").setRequired(true))
    .addStringOption((o) => o.setName("message").setDescription("Nội dung").setRequired(true)),
  new SlashCommandBuilder().setName("inviteme").setDescription("Link mời bot"),
  new SlashCommandBuilder().setName("joinsupport").setDescription("Link server hỗ trợ"),
  new SlashCommandBuilder().setName("credits").setDescription("Credits"),
  new SlashCommandBuilder().setName("report").setDescription("Báo cáo user cho staff")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Lý do").setRequired(true)),
  new SlashCommandBuilder().setName("afklist").setDescription("Danh sách AFK"),
  new SlashCommandBuilder().setName("myreminders").setDescription("Nhắc nhở của bạn"),
  new SlashCommandBuilder().setName("confesslist").setDescription("Confession gần nhất (staff)"),
  new SlashCommandBuilder().setName("topcoins").setDescription("Top richest"),
  new SlashCommandBuilder().setName("topxp").setDescription("Top XP"),
  new SlashCommandBuilder().setName("insult").setDescription("Chọc ghẹo ai đó")
    .addUserOption((o) => o.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder().setName("russian").setDescription("Cò quay Nga 🔫"),
  new SlashCommandBuilder().setName("luck").setDescription("Đo may mắn")
    .addUserOption((o) => o.setName("user").setDescription("User")),
  new SlashCommandBuilder().setName("wisdom").setDescription("Lời hay ý đẹp"),
  new SlashCommandBuilder().setName("advice").setDescription("Lời khuyên ngẫu nhiên"),
  new SlashCommandBuilder().setName("joke").setDescription("Joke ngẫu nhiên"),
  new SlashCommandBuilder().setName("fact").setDescription("Fact hay ho"),
  new SlashCommandBuilder().setName("typerace").setDescription("Thử tốc độ gõ"),
  new SlashCommandBuilder().setName("pikachu").setDescription("Pika pika!"),
].map((c) => c.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

(async () => {
  try {
    if (DEV_GUILD_IDS.length > 0) {
      for (const gid of DEV_GUILD_IDS) {
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, gid), { body: commands });
        console.log(`✓ Registered guild commands in ${gid}`);
      }
    } else {
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
      console.log("✓ Registered global commands (may take up to 1 hour)");
    }
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();