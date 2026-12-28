# PortBridge REST API v1, Resellers & Telegram Sell-Bot Guide

PortBridge includes a built-in scoped **REST API v1** and **HMAC-signed webhooks** so you can connect commercial Telegram sell-bots, billing websites, or multi-reseller workflows without touching server infrastructure.

---

## 1. Authentication & Scopes

1. In the Web Panel, open **Settings → API & Bots** (or **Users → API Keys** if signed in as a Reseller).
2. Click **Create API Key**, pick a descriptive name and the minimum scopes you need, and copy the `pb_live_...` secret (shown once).
3. Send the key in the `Authorization` header on every request:

```http
Authorization: Bearer pb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Content-Type: application/json
```

> **Security Notes**
> - API routes follow your Panel's **Secret Login URL Path** (for example `https://panel.example.com:2096/k9x4m2/api/v1/...`).
> - Dedicated Subscription Mirror domains (`Cloudflare` / `Bunny` / `Iran Relay`) strictly serve `/pb-sub/*` only and always return `404` for `/api/v1/*`.
> - Reseller API keys are automatically locked to that reseller's own users and credit pool (`max_users` and `quota_pool_bytes`) and cannot be granted `*` or `plans:write`.

### Available Scopes

| Scope | Owner | Reseller | Grants |
|---|:---:|:---:|---|
| `users:read` | Yes | Yes | List users, inspect a user by ID or username |
| `users:write` | Yes | Yes | Create, bulk-create, edit, renew, enable/disable, revoke link, reset usage, delete users |
| `plans:read` | Yes | Yes | List subscription plans |
| `plans:write` | Yes | No | Reserved for owner plan management |
| `stats:read` | Yes | Yes | Read aggregate user & traffic statistics (plus reseller pool balance) |
| `*` | Yes | No | Full owner API v1 access |

---

## 2. REST API v1 Endpoints

All responses return JSON with `"ok": true` on success or `{"ok": false, "error": "..."}` on error.

### Health & Key Info
```bash
curl -H "Authorization: Bearer $PB_API_KEY" \
  "$PB_PANEL_URL/api/v1/health"
```
Returns `version`, `role` (`"owner"` or `"reseller"`), `admin_id`, `scopes`, and `reseller_quota` (for reseller keys).

### List Plans (`plans:read`)
```bash
curl -H "Authorization: Bearer $PB_API_KEY" \
  "$PB_PANEL_URL/api/v1/plans"
```

### Summary Stats (`stats:read`)
```bash
curl -H "Authorization: Bearer $PB_API_KEY" \
  "$PB_PANEL_URL/api/v1/stats"
```

### List Users (`users:read`)
```bash
curl -H "Authorization: Bearer $PB_API_KEY" \
  "$PB_PANEL_URL/api/v1/users?q=ali&status=active&limit=50&offset=0"
```
Query parameters: `q` (username/note search), `status` (`active`, `online`, `on_hold`, `limited`, `expired`, `disabled`), `plan_id`, `limit`, `offset`.

### Create User from Plan (`users:write`)
```bash
curl -X POST "$PB_PANEL_URL/api/v1/users" \
  -H "Authorization: Bearer $PB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "tg_987654321",
    "plan_id": "pln_xxxxxxxx",
    "on_hold": true,
    "note": "Telegram order #1042"
  }'
```
Returns `201 Created` with `user` including `id`, `username`, `sub_url` (1-click PortBridge link with automatic mirror failover), `status`, `quota_bytes`, `expires_at`, and `remaining_bytes`.

Custom limits (`quota_gb`, `duration_days`, `max_devices`, `speed_limit_mbps`, `reserve_policy`, `reserve_multiplier`, `reset_strategy`) can also be supplied directly; omitted fields inherit from `plan_id`.

### Bulk Create Voucher Accounts (`users:write`)
```bash
curl -X POST "$PB_PANEL_URL/api/v1/users/bulk" \
  -H "Authorization: Bearer $PB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prefix": "vip",
    "count": 10,
    "plan_id": "pln_xxxxxxxx",
    "on_hold": true
  }'
```

### Lookup, Edit, Renew, Revoke & Delete by ID or Username
The `{ref}` path parameter accepts **either** the internal user ID (`usr_...`) **or** the exact `username`:

| Method & Path | Scope | Description |
|---|---|---|
| `GET /api/v1/users/{ref}` | `users:read` | Fetch single user status, live usage, remaining bytes, and `sub_url` |
| `PUT /api/v1/users/{ref}` | `users:write` | Update user fields (`quota_gb`, `max_devices`, `note`, `status`, `plan_id`, etc.) |
| `POST /api/v1/users/{ref}/renew` | `users:write` | Renew account: `{"add_quota_gb": 50, "add_days": 30, "reset_usage": true}` |
| `POST /api/v1/users/{ref}/status` | `users:write` | Enable or disable: `{"status": "disabled"}` or `{"status": "active"}` |
| `POST /api/v1/users/{ref}/revoke` | `users:write` | Rotate subscription link (`{"rotate_auth": true}` also disconnects active sessions) |
| `POST /api/v1/users/{ref}/reset-usage` | `users:write` | Zero out used traffic counters |
| `DELETE /api/v1/users/{ref}` | `users:write` | Permanently delete user (refunds only unused GB credit to reseller pool) |

---

## 3. User Quota & Expiry Webhooks (`X-PortBridge-Signature`)

Enable user alerts under **Settings → Alerts**:
1. Check **Enable Automatic Alerts** and **A VPN user hits 80% / 100% quota, is within 3 days of expiry, or expires**.
2. Enter your bot's HTTPS **Webhook URL** (and/or your admin Telegram Bot Token + Chat ID).
3. Set an optional **Webhook Signing Secret** so your bot can verify every webhook cryptographically.

### Events Emitted

| Event | Trigger | Deduplication |
|---|---|---|
| `user.quota_80` | Active user crosses 80% of data quota | Once per quota/reset cycle (re-arms on renew/reset) |
| `user.quota_100` | User hits 100% quota (`limited`) | Once per quota/reset cycle (re-arms on renew/reset) |
| `user.expiring_3d` | Active user has `<= 72h` before expiry | Once per expiry timestamp (re-arms on renew) |
| `user.expired` | User transitions to `expired` | Once per expiry timestamp (re-arms on renew) |

### Webhook Payload & Signature Verification

Each webhook request sends:
- `X-PortBridge-Event`: event name (e.g. `user.quota_80`)
- `X-PortBridge-Signature`: `sha256=<hex_hmac_sha256>` (present whenever a Webhook Signing Secret is configured)

```json
{
  "event": "user.quota_80",
  "title": "User Quota 80% Reached",
  "text": "User tg_987654321 has used 40.2 GB / 50.0 GB (80%).",
  "panel": "PortBridge Panel",
  "timestamp": "2026-12-28T10:30:00Z",
  "data": {
    "user_id": "usr_a1b2c3d4",
    "username": "tg_987654321",
    "owner_admin_id": "",
    "status": "active",
    "quota_bytes": 53687091200,
    "used_bytes": 43164421324,
    "used_pct": 80,
    "expires_at": "2027-01-20T00:00:00Z",
    "remaining_hours": 540
  }
}
```

Verify the signature in Python using constant-time comparison:

```python
import hashlib, hmac

def verify_signature(secret: str, raw_body: bytes, header_val: str) -> bool:
    if not secret:
        return True
    expected = "sha256=" + hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, (header_val or "").strip())
```

---

## 4. Starter Telegram Sell-Bot Template

A complete, zero-dependency Python 3 reference bot is included at [docs/examples/telegram_sell_bot.py](examples/telegram_sell_bot.py). It demonstrates:
- `/plans` — lists live Plans from `GET /api/v1/plans`
- `/buy <plan_id>` — provisions an `on_hold` subscriber account via `POST /api/v1/users` and returns the 1-click PortBridge subscription link
- `/status` — shows remaining GB, expiry, and status via `GET /api/v1/users/{username}`
- `/renew` — extends an existing user via `POST /api/v1/users/{username}/renew`
- Built-in webhook receiver verifying `X-PortBridge-Signature` and automatically DMing the customer on Telegram when their account hits 80% quota, 100% quota, 3-day expiry warning, or expiration.

### Quick Start

```bash
export PB_PANEL_URL="https://panel.example.com:2096/your-secret-path"
export PB_API_KEY="pb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
export PB_WEBHOOK_SECRET="choose-a-strong-random-secret"
export TG_BOT_TOKEN="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
export TG_ADMIN_CHAT_ID="123456789"
export WEBHOOK_BIND="127.0.0.1:8088"

python3 docs/examples/telegram_sell_bot.py
```
