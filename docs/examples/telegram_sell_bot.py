#!/usr/bin/env python3
"""PortBridge Commercial Telegram Sell-Bot Starter (Zero Dependencies, Python 3.9+).

Connects to PortBridge's scoped REST API v1 (/api/v1/*) and listens for
HMAC-signed PortBridge quota/expiry webhooks (X-PortBridge-Signature).

Environment variables:
  PB_PANEL_URL        Panel base URL including secret path, e.g. https://panel.example.com:2096/k9x4m2
  PB_API_KEY          Scoped API key created in Settings -> API & Bots (pb_live_...)
  PB_WEBHOOK_SECRET   Optional HMAC-SHA256 secret configured in Settings -> Alerts
  PB_INSECURE_TLS     Set to "1" only if your panel uses a self-signed IP certificate
  TG_BOT_TOKEN        Telegram bot token from @BotFather
  TG_ADMIN_CHAT_ID    Optional admin chat ID for payment/error notices
  WEBHOOK_BIND        Bind address for PortBridge webhook receiver (default: 127.0.0.1:8088)
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

PB_PANEL_URL = os.environ.get("PB_PANEL_URL", "").rstrip("/")
PB_API_KEY = os.environ.get("PB_API_KEY", "").strip()
PB_WEBHOOK_SECRET = os.environ.get("PB_WEBHOOK_SECRET", "").strip()
PB_INSECURE_TLS = os.environ.get("PB_INSECURE_TLS", "") == "1"
TG_BOT_TOKEN = os.environ.get("TG_BOT_TOKEN", "").strip()
TG_ADMIN_CHAT_ID = os.environ.get("TG_ADMIN_CHAT_ID", "").strip()
WEBHOOK_BIND = os.environ.get("WEBHOOK_BIND", "127.0.0.1:8088")

GIB = 1024 ** 3


def _ssl_context() -> ssl.SSLContext | None:
    if not PB_INSECURE_TLS:
        return None
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def pb_request(method: str, path: str, body: dict[str, Any] | None = None) -> tuple[int, dict[str, Any]]:
    url = f"{PB_PANEL_URL}/api/v1{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {
        "Authorization": f"Bearer {PB_API_KEY}",
        "Accept": "application/json",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20, context=_ssl_context()) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            payload = json.loads(raw)
        except Exception:
            payload = {"ok": False, "error": raw or str(exc)}
        return exc.code, payload


def tg_call(method: str, payload: dict[str, Any]) -> dict[str, Any]:
    url = f"https://api.telegram.org/bot{TG_BOT_TOKEN}/{method}"
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=35) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def tg_send(chat_id: int | str, text: str) -> None:
    try:
        tg_call("sendMessage", {
            "chat_id": chat_id,
            "text": text,
            "disable_web_page_preview": True,
        })
    except Exception as exc:
        print(f"[tg] sendMessage({chat_id}) error: {exc}", flush=True)


def fmt_gb(n: int) -> str:
    if n <= 0:
        return "Unlimited"
    return f"{n / GIB:.1f} GB"


def username_for_chat(chat_id: int) -> str:
    return f"tg_{abs(int(chat_id))}"


def verify_webhook_sig(raw_body: bytes, header_val: str) -> bool:
    if not PB_WEBHOOK_SECRET:
        return True
    expected = "sha256=" + hmac.new(PB_WEBHOOK_SECRET.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, (header_val or "").strip())


class WebhookHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[webhook] {fmt % args}", flush=True)

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0 or length > 1024 * 1024:
            self.send_response(400)
            self.end_headers()
            return
        raw = self.rfile.read(length)
        sig = self.headers.get("X-PortBridge-Signature", "")
        if not verify_webhook_sig(raw, sig):
            self.send_response(401)
            self.end_headers()
            return
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_response(400)
            self.end_headers()
            return

        event = str(payload.get("event") or "")
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        username = str(data.get("username") or "")
        text = str(payload.get("text") or f"PortBridge alert: {event}")

        # Automatically notify customers whose username follows tg_<chat_id>.
        if username.startswith("tg_") and username[3:].isdigit():
            customer_chat_id = int(username[3:])
            friendly = {
                "user.quota_80": "Heads up: you have used 80% of your VPN data quota. Send /renew anytime to top up.",
                "user.quota_100": "Your VPN data quota has been reached. Send /renew to restore access immediately.",
                "user.expiring_3d": "Reminder: your VPN subscription expires in less than 3 days. Send /renew to extend.",
                "user.expired": "Your VPN subscription has expired. Send /renew to reactivate your 1-click link.",
            }.get(event, text)
            tg_send(customer_chat_id, friendly)

        if TG_ADMIN_CHAT_ID:
            tg_send(TG_ADMIN_CHAT_ID, f"[{event}] {text}")

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok":true}')


def handle_command(chat_id: int, text: str) -> None:
    parts = text.strip().split()
    cmd = parts[0].lower().split("@")[0] if parts else ""
    uname = username_for_chat(chat_id)

    if cmd in ("/start", "/help"):
        tg_send(
            chat_id,
            "Welcome to PortBridge VPN Bot!\n\n"
            "Commands:\n"
            "/plans - View available VPN plans\n"
            "/buy <plan_id> - Create your account & get 1-click link\n"
            "/status - Check remaining GB & expiry\n"
            "/renew [days] [gb] - Renew / top up your account (demo)",
        )
        return

    if cmd == "/plans":
        code, resp = pb_request("GET", "/plans")
        if code != 200 or not resp.get("ok"):
            tg_send(chat_id, f"Could not load plans: {resp.get('error', code)}")
            return
        plans = resp.get("plans") or []
        if not plans:
            tg_send(chat_id, "No plans are configured on the panel yet.")
            return
        lines = ["Available Plans:"]
        for p in plans:
            q = fmt_gb(int(p.get("quota_bytes") or 0))
            d = int(p.get("duration_days") or 0)
            dur = f"{d} days" if d > 0 else "No expiry"
            lines.append(f"- {p['name']} ({q} | {dur}) -> /buy {p['id']}")
        tg_send(chat_id, "\n".join(lines))
        return

    if cmd == "/buy":
        if len(parts) < 2:
            tg_send(chat_id, "Usage: /buy <plan_id>  (send /plans first)")
            return
        plan_id = parts[1].strip()
        # In production, verify payment BEFORE calling POST /api/v1/users.
        code, resp = pb_request("POST", "/users", {
            "username": uname,
            "plan_id": plan_id,
            "on_hold": True,
            "note": f"Telegram chat {chat_id}",
        })
        if code in (200, 201) and resp.get("ok"):
            u = resp["user"]
            tg_send(
                chat_id,
                f"Your VPN account is ready!\n"
                f"Status: {u.get('status')} (countdown starts on first connect)\n"
                f"1-Click Subscription Link:\n{u.get('sub_url')}",
            )
            return
        if code == 409:
            tg_send(chat_id, "You already have an account! Send /status to view your link or /renew to extend it.")
            return
        tg_send(chat_id, f"Order failed: {resp.get('error', code)}")
        return

    if cmd == "/status":
        code, resp = pb_request("GET", f"/users/{urllib.parse.quote(uname, safe='')}")
        if code == 404:
            tg_send(chat_id, "You do not have an account yet. Send /plans to get started.")
            return
        if code != 200 or not resp.get("ok"):
            tg_send(chat_id, f"Could not check status: {resp.get('error', code)}")
            return
        u = resp["user"]
        used = int(u.get("used_total_bytes") or 0)
        quota = int(u.get("quota_bytes") or 0)
        exp = u.get("expires_at") or ("Starts on first connect" if u.get("status") == "on_hold" else "Never")
        tg_send(
            chat_id,
            f"Account: {u.get('username')}\n"
            f"Status: {u.get('status')}\n"
            f"Usage: {used / GIB:.2f} GB / {fmt_gb(quota)}\n"
            f"Expires: {exp}\n\n"
            f"1-Click Link:\n{u.get('sub_url')}",
        )
        return

    if cmd == "/renew":
        # Demo command — replace with your payment gateway verification before production use!
        try:
            add_days = int(parts[1]) if len(parts) >= 2 else 30
            add_gb = float(parts[2]) if len(parts) >= 3 else 50.0
            if add_days < 0 or add_gb < 0:
                raise ValueError("negative values not allowed")
        except ValueError:
            tg_send(chat_id, "Usage: /renew [days] [gb]  (example: /renew 30 50)")
            return
        code, resp = pb_request("POST", f"/users/{urllib.parse.quote(uname, safe='')}/renew", {
            "add_days": add_days,
            "add_quota_gb": add_gb,
            "reset_usage": False,
        })
        if code != 200 or not resp.get("ok"):
            tg_send(chat_id, f"Renew failed: {resp.get('error', code)}")
            return
        u = resp["user"]
        tg_send(
            chat_id,
            f"Renewed! Added +{add_days} days and +{add_gb:.0f} GB.\n"
            f"New Status: {u.get('status')}\n"
            f"Expires: {u.get('expires_at') or 'Never'}",
        )


def poll_telegram() -> None:
    offset = 0
    while True:
        try:
            res = tg_call("getUpdates", {"timeout": 25, "offset": offset})
            for upd in res.get("result") or []:
                offset = max(offset, int(upd["update_id"]) + 1)
                msg = upd.get("message") or {}
                chat = msg.get("chat") or {}
                text = msg.get("text") or ""
                if chat.get("id") and text.startswith("/"):
                    handle_command(int(chat["id"]), text)
        except Exception as exc:
            print(f"[tg] poll error: {exc}", flush=True)
            time.sleep(3)


def main() -> None:
    if not PB_PANEL_URL or not PB_API_KEY or not TG_BOT_TOKEN:
        raise SystemExit("Set PB_PANEL_URL, PB_API_KEY, and TG_BOT_TOKEN before running.")

    code, health = pb_request("GET", "/health")
    if code != 200 or not health.get("ok"):
        raise SystemExit(f"PortBridge API v1 health check failed ({code}): {health}")
    print(f"[bot] Connected to PortBridge {health.get('version')} as role={health.get('role')}", flush=True)

    host, _, port_str = WEBHOOK_BIND.rpartition(":")
    server = ThreadingHTTPServer((host or "127.0.0.1", int(port_str or "8088")), WebhookHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"[webhook] Listening on http://{WEBHOOK_BIND}", flush=True)

    poll_telegram()


if __name__ == "__main__":
    main()
