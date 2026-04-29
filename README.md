# AECRBRAVES Discord Bot

Self-hosted Discord bot that reads its configuration from the **AECRBRAVES web dashboard** (Lovable Cloud / Supabase).

The dashboard and bot share the **same database** — when you change settings in the dashboard, the bot picks them up within 30 seconds (or instantly with `/reload`).

---

## 1. Create your Discord application

1. Go to https://discord.com/developers/applications → **New Application**.
2. Sidebar → **Bot** → **Reset Token** → copy it (= `DISCORD_BOT_TOKEN`).
3. Sidebar → enable **Privileged Gateway Intents**: ✅ Server Members, ✅ Message Content.
4. Sidebar → **OAuth2** → copy **Client ID** (= `DISCORD_CLIENT_ID`).
5. **OAuth2 → URL Generator**: scopes = `bot`, `applications.commands`. Permissions = at least `Administrator` (or pick what you need: Ban, Kick, Timeout, Manage Messages, Manage Roles, View Channels, Send Messages). Copy the generated URL and use it to invite the bot to your server.
6. **OAuth2 → Redirects** (only needed for the dashboard login, not the bot itself): add `https://YOUR-DASHBOARD-URL/auth/discord/callback`.

## 2. Configure

```bash
cd bot
cp .env.example .env
# Fill in DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
# (Get the Supabase values from your Lovable Cloud project — Cloud → Settings → API)
```

## 3. Install & register slash commands

```bash
npm install
# For local testing, set DEV_GUILD_IDS=your_test_server_id in .env (commands appear instantly)
npm run deploy-commands
```

## 4. Run

```bash
# Development (auto-reload)
npm run dev

# Production
npm run build
npm start
```

---

## Deploying 24/7

### Railway (recommended, free tier available)

1. Create a new Railway project, point it at this `bot/` folder (or push it to its own GitHub repo).
2. Add environment variables (same as `.env`).
3. Build command: `npm install && npm run build`
4. Start command: `npm start`

### Fly.io

```bash
fly launch       # accept defaults, no public ports needed
fly secrets set DISCORD_BOT_TOKEN=... DISCORD_CLIENT_ID=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=...
fly deploy
```

### VPS / Raspberry Pi

Use `pm2` for crash recovery:

```bash
npm install -g pm2
npm run build
pm2 start dist/index.js --name nova-bot
pm2 save
pm2 startup        # follow the printed instructions
```

---

## Available slash commands

- `/ping` `/help` `/serverinfo`
- `/ban` `/kick` `/mute` `/unmute` `/warn` `/clear`
- `/reload` — clears the config cache (so dashboard changes apply instantly)

The bot also reacts to:
- **Welcome / goodbye / autorole** — when members join or leave
- **Auto-mod** — anti-spam, anti-invite, anti-link, banned words
- **Custom prefix commands** — set in the dashboard
- **Mod log** — every action is sent to the channel you configured

## How config sync works

Each guild's settings are cached in memory for 30 seconds. Either:
- wait up to 30s after saving in the dashboard, **or**
- run `/reload` in the server to apply changes immediately.

---

## Troubleshooting

- **Slash commands don't show up** → run `npm run deploy-commands` again. Global commands take up to 1 hour to propagate; use `DEV_GUILD_IDS` for instant testing.
- **Welcome / member events don't fire** → enable **Server Members Intent** in the Discord developer portal.
- **Auto-mod doesn't delete messages** → enable **Message Content Intent**.
- **Bot says "Bot not added" in dashboard** → make sure the bot is online and you've invited it to the server. The bot upserts the guild row on `ClientReady` and `GuildCreate`.