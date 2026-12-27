# Dedicated Subscription Delivery & Backup Mirrors

PortBridge lets you serve VPN subscription links (`/pb-sub/<token>`) through one or more dedicated mirrors so that:

1. **Your private Admin Panel URL, IP, port, and login path are never exposed** in user subscription links or QR codes.
2. **Subscription mirror hostnames are strictly isolated:** requests hitting the Panel through a mirror hostname can only access `GET`/`HEAD /pb-sub/<token>`. Every other path (`/`, `/api/*`, `/hub/*`, admin login) returns `404`.
3. **Automatic multi-mirror failover works from Day 1:** when you configure 2 or more mirrors, PortBridge embeds the backup mirror addresses inside a compact `?m=...` query parameter on the single subscription link/QR code and returns an `X-PB-Sub-Mirrors` header on every sync. If the primary domain is blocked or returns an ISP block page, PortBridge Windows and Android apps automatically retry HTTPS with TLS SNI fragmentation and then fail over to the backup mirrors.

Configure mirrors in the Web Panel under **VPN → Subscription Delivery & Backup Mirrors → + Add Mirror**.

---

## Delivery Methods

### 1. Iran Relay Mirror (No CDN or Domain Needed)

Runs a lightweight, read-only HTTPS `/pb-sub/*` server directly on any connected Relay server (requires Relay agent `v0.17.216+`).

- The Panel automatically pushes updated token snapshots whenever you create, edit, rotate, or delete VPN configs or change Emergency Reserve access.
- Responds in ~10 ms inside Iran and keeps working even if the Panel restarts.
- Optional: point a DNS `A` record (e.g. `sub.example.com` → Relay IP) and enter it in **Custom Domain** so users see your domain instead of the Relay IP.

### 2. Cloudflare CDN (1-Click with Your Domain)

Add a Cloudflare API token in **DNS & CDN**, then choose **Cloudflare CDN** in **+ Add Mirror**:

- Creates a neutral proxied subdomain (e.g. `sync-a1b2c3.yourdomain.com`), wildcard SSL certificate, and a Cloudflare Origin Rule to serve subscriptions on standard port `443`.
- Deleting the mirror cleans up the DNS record and Origin Rule automatically.

### 3. Bunny CDN (Zero Domain Required)

Add a Bunny CDN account in **DNS & CDN**, then choose **Bunny CDN** in **+ Add Mirror**:

- Creates a Pull Zone on `*.b-cdn.net` with caching bypassed and forwards `Host` cleanly so the Panel enforces read-only `/pb-sub/*` isolation.

### 4. Custom URL (Your Own Reverse Proxy or Cloudflare Worker)

Use **Custom URL** if you host your own Nginx, Caddy, or Cloudflare Worker in front of your Panel. The Panel also shows pre-filled copy-paste snippets inside **+ Add Mirror → Custom URL → Setup Guide**.

#### Option A: Caddy (Automatic HTTPS)

Point a DNS `A` record (`sub.example.com` → your proxy server IP), add this to `/etc/caddy/Caddyfile`, and run `systemctl reload caddy`:

```caddy
sub.example.com {
  handle /pb-sub/* {
    reverse_proxy https://YOUR_PANEL_HOST:YOUR_PANEL_PORT {
      transport http {
        tls_insecure_skip_verify
      }
      header_up Host sub.example.com
    }
  }
  handle {
    respond 404
  }
}
```

#### Option B: Nginx

Point `sub.example.com` to your Nginx server, obtain a Let's Encrypt certificate with Certbot, and add:

```nginx
server {
    listen 443 ssl http2;
    server_name sub.example.com;

    ssl_certificate     /etc/letsencrypt/live/sub.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/sub.example.com/privkey.pem;

    location ^~ /pb-sub/ {
        proxy_pass https://YOUR_PANEL_HOST:YOUR_PANEL_PORT;
        proxy_ssl_server_name on;
        proxy_ssl_verify off;
        proxy_set_header Host sub.example.com;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_buffering off;
    }

    location / {
        return 404;
    }
}
```

Reload Nginx with `nginx -t && systemctl reload nginx`.

#### Option C: Cloudflare Worker (Free Tier)

Create a Worker in **Cloudflare Dashboard → Workers & Pages**, attach a custom domain route (recommended since `*.workers.dev` is often filtered), and deploy:

```js
const PANEL_ORIGIN = "https://YOUR_PANEL_HOST:YOUR_PANEL_PORT";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/pb-sub/")) {
      return new Response("Not Found", { status: 404 });
    }
    const resp = await fetch(PANEL_ORIGIN + url.pathname + url.search, {
      method: request.method,
      headers: {
        "User-Agent": request.headers.get("User-Agent") || "PortBridge-SubProxy",
        "X-Forwarded-Proto": "https",
      },
      redirect: "manual",
    });
    return new Response(resp.body, { status: resp.status, headers: resp.headers });
  },
};
```

> Note: Cloudflare Workers require the upstream `PANEL_ORIGIN` to present a valid TLS certificate (e.g., Panel domain with Let's Encrypt on port `443`, `2053`, `2083`, `2087`, `2096`, or `8443`).

Then enter `https://sub.example.com` in **+ Add Mirror → Custom URL**.

---

## Recommended Multi-Mirror Setup

For maximum reliability in harsh networks, combine **two independent paths**:

1. **Primary:** Cloudflare CDN or Bunny CDN (or Custom Domain)
2. **Backup:** Iran Relay Mirror (always reachable locally inside Iran even if foreign domains/CDNs are blocked)

If you ever switch **Primary** later in the Panel, existing Windows and Android apps automatically learn the new order on their next sync via `X-PB-Sub-Mirrors`.
