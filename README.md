<div align="center">

<a href="https://nima786.github.io/portbridge-releases/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://nima786.github.io/portbridge-releases/assets/banner-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://nima786.github.io/portbridge-releases/assets/banner-light.png">
    <img alt="PortBridge — پلتفرم جامع تانل معکوس و مستقیم، پنل مدیریت سرورها و پروکسی تلگرام" src="https://nima786.github.io/portbridge-releases/assets/banner-light.png" width="100%">
  </picture>
</a>

<br>

[![Website](https://img.shields.io/badge/Website-PortBridge%20Docs-059669?style=for-the-badge)](https://nima786.github.io/portbridge-releases/)
[![Releases](https://img.shields.io/github/v/release/Nima786/portbridge-releases?label=Latest%20Release&color=1d4ed8&style=for-the-badge)](https://github.com/Nima786/portbridge-releases/releases/latest)
[![Telegram Bot](https://img.shields.io/badge/Telegram-@portbridge__bot-26A5E4?logo=telegram&logoColor=white&style=for-the-badge)](https://t.me/portbridge_bot)

**[🌐 مشاهده راهنما با فونت فارسی وزیرمتن (سایت رسمی)](https://nima786.github.io/portbridge-releases/)**

**[🇮🇷 راهنمای کامل فارسی](#-راهنمای-فارسی-portbridge)** &nbsp;·&nbsp; **[🇬🇧 English Overview](#-english-overview)** &nbsp;·&nbsp; **[⚡ نصب سریع](#-نصب-سریع-یک-دستور)** &nbsp;·&nbsp; **[💎 نسخه رایگان و Pro](#-مقایسه-نسخه-رایگان-و-حرفه‌ای)**

</div>

---

<div dir="rtl">

## 🇮🇷 راهنمای فارسی PortBridge

### سامانه PortBridge دقیقاً چیست و چه مشکلی را حل می‌کند؟

اگر یک **سرور ایران** و یک یا چند **سرور خارج** (دارای Xray / 3X-UI یا هر سرویس دیگری) دارید، احتمالاً با این مشکلات آشنا هستید:
- فیلتر شدن یا افت شدید سرعت تانل بین سرور ایران و خارج،
- سختی تست کردن پروتکل‌ها و CDNهای مختلف روی اپراتورهای ایران (همراه اول، ایرانسل، رایتل، شاتل، مخابرات)،
- نیاز به ابزارهای جداگانه برای تانل، اسکن IP تمیز، تنظیم Cloudflare/Bunny/Fastly و پروکسی تلگرام.

**ابزار PortBridge همه این امکانات را در یک برنامه واحد، سبک (نوشته‌شده با Go) و دارای پنل وب گرافیکی جمع کرده است** تا بدون درگیر شدن با فایل‌های کانفیگ پیچیده، کل سرورها و تانل‌های خود را از یک صفحه مدیریت کنید.

---

### ✨ امکانات کلیدی PortBridge

#### ۱. پنل وب مدرن و مدیریت متمرکز سرورها (Web Panel & Fleet)
- **افزودن خودکار سرورها از داخل پنل:** سرورهای ایران (Relay) و خارج (Foreign) را تنها با چند کلیک به پنل متصل کنید.
- **نصب آفلاین روی سرورهای ایران:** اگر سرور ایران به گیت‌هاب دسترسی نداشته باشد، پنل نسخه خودش را مستقیماً و به‌صورت امن به آن سرور ارسال و نصب می‌کند.
- **مانیتورینگ زنده و واقعی:** نمایش لحظه‌ای CPU، رم، ترافیک مصرفی، تعداد کاربران آنلاین (IPهای یکتا و کانکشن‌های فعال) و سرعت لحظه‌ای آپلود و دانلود روی هر سرور.
- **آپدیت یک‌کلیکی همه سرورها:** با یک کلیک، پنل و تمام سرورهای متصل به‌نوبت و بدون از دست رفتن تنظیمات به جدیدترین نسخه آپدیت می‌شوند.
- **دامنه اختصاصی با SSL رایگان و مسیر مخفی ورود:** اتصال خودکار دامنه با گواهی Let's Encrypt و امکان تعریف مسیر مخفی (Secret Path) برای جلوگیری از شناسایی پنل توسط اسکنرها.

#### ۲. تانل‌های هوشمند مستقیم و معکوس (Direct & Reverse Tunnels)
- پشتیبانی از هر دو حالت **Direct** (اتصال از ایران به خارج) و **Reverse** (اتصال از خارج به ایران بدون نیاز به باز بودن پورت تانل روی سرور خارج).
- **مجموعه کامل پروتکل‌های عبوری و استتار ترافیک:**
  - **استتار ترافیک با Fake TLS و HTTPS Website Disguise** (استتار ترافیک با SNI سایت‌های مجاز به همراه محافظت Real-Website)
  - **پروتکل‌های مدرن <span dir="ltr">WebSocket</span>، <span dir="ltr">XHTTP</span>، <span dir="ltr">gRPC</span> و <span dir="ltr">HTTP/3</span>** (سازگار با مسیر مستقیم و شبکه‌های CDN)
  - **حالت‌های ضد پکت‌لاس <span dir="ltr">KCP + FEC</span>، <span dir="ltr">WebRTC</span> و <span dir="ltr">Asymmetric / Multi-Path</span>** (مقاوم در برابر پکت‌لاس و اختلال بالا)
  - حفظ IP واقعی کاربران با **PROXY Protocol** و پشتیبانی از Multi-Hop (تانل چندمرحله‌ای).
- **ابزار هوشمند Find Best Tunnel Mode:** خودش تمام حالت‌ها و پورت‌ها را بین دو سرور تست می‌کند و سریع‌ترین و پایدارترین حالتی که از شبکه شما عبور می‌کند را به شما نشان می‌دهد.

#### ۳. سیستم Auto-Heal و Failover خودکار
- پایش پیوسته سلامت تانل و جریان واقعی داده (نه فقط پینگ ساده!).
- در صورت مسدود شدن یا افت شدید مسیر اصلی، تانل به‌صورت خودکار روی مسیر پشتیبان (CDN یا IP/سرور دوم) سوئیچ می‌کند و پس از بهبود مسیر اصلی دوباره پایدار می‌ماند.

#### ۴. آزمایشگاه Direct Config Lab + ارسال یک‌کلیکی به 3X-UI
- بدون کوچک‌ترین تغییری در 3X-UI اصلی، یک محیط تست کاملاً ایزوله و موقت روی سرور خارج می‌سازد.
- به‌صورت خودکار انواع کانفیگ‌های مدرن (**<span dir="ltr">VLESS Reality</span>**، **<span dir="ltr">XHTTP</span>**، **<span dir="ltr">WebSocket</span>**، **<span dir="ltr">gRPC</span>**، **<span dir="ltr">TLS Fragmentation</span>** و مسیرهای **<span dir="ltr">Cloudflare / Bunny / Fastly CDN</span>**) را با گواهی SSL موقت و لینک سابسکریپشن آماده می‌کند.
- یک **صفحه تست مهمان بدون نیاز به لاگین** می‌سازد تا شما یا کاربرانتان روی سیم‌کارت‌های مختلف (همراه اول، ایرانسل، رایتل، شاتل و…) تست بگیرید و دقیقاً ببینید کدام کانفیگ بهترین سرعت را دارد.
- پس از پیدا کردن کانفیگ برنده، با **یک کلیک** همان کانفیگ را به پنل **3X-UI** منتقل و دائمی کنید (و تمام فایل‌ها، رکوردهای DNS و گواهی‌های موقت آزمایشگاه به‌طور خودکار پاک می‌شوند).

#### ۵. پروکسی وب بومی تلگرام (`tg://webproxy`)
- ساخت پروکسی رسمی و پرسرعت تلگرام بدون نیاز به MTProxy قدیمی و بدون نیاز به روشن کردن VPN.
- پشتیبانی از ۳ حالت مختلف: **Bunny CDN**، **Cloudflare CDN** (با ساخت خودکار Origin Rules حتی اگر پورت `443` سرور شما اشغال باشد!) و **Direct TLS**.
- تولید آنی لینک یک‌کلیکی `https://t.me/webproxy`، لینک مستقیم `tg://webproxy` و **QR Code** به همراه قابلیت چرخش آنی کلید (Rotate Secret).

#### ۶. مدیریت یکپارچه CDNها + اسکنر محلی IP تمیز
- **مدیریت <span dir="ltr">Cloudflare</span>، <span dir="ltr">Bunny CDN</span> و <span dir="ltr">Fastly</span>** مستقیماً از داخل پنل وب (ذخیره رمزنگاری‌شده کلیدهای API با AES-256-GCM).
- ساخت خودکار رکورد <span dir="ltr">DNS</span>، <span dir="ltr">Pull Zone</span>های بانی (همراه با <span dir="ltr">WebSocket</span>، <span dir="ltr">Cache Bypass</span> و <span dir="ltr">SSL</span> رایگان) و سرویس‌های <span dir="ltr">VCL</span> در فستلی (همراه با <span dir="ltr">Cache Bypass</span> و <span dir="ltr">Streaming Miss</span>).
- **برنامه مستقل Local ISP Clean-IP Scanner** (برای ویندوز، مک، لینوکس و اندروید/Termux): تست واقعی TLS، پینگ، سرعت دانلود و آپلود برای Cloudflare، Bunny و Fastly مستقیماً از روی اینترنت خانگی یا هات‌اسپات موبایل خودتان!

#### ۷. امنیت، تیونینگ شبکه، سهمیه و بکاپ کامل
- **تیونینگ یک‌کلیکی سرور (BBR و بهینه‌سازی TCP/Kernel)** و **فایروال هوشمند (Abuse Shield)** برای قفل کردن پورت‌ها.
- **سهمیه ترافیک (Traffic Quotas)** و **محدودیت تعداد IP همزمان (Per-IP Abuse Guard)**.
- **بکاپ و بازیابی کامل پنل (Panel Migration)** با رمزنگاری اختیاری، به همراه اعلان‌های تلگرامی.

---

### ⚡ نصب سریع (یک دستور)

این دستور را با دسترسی `root` روی سرور لینوکس خود (Ubuntu / Debian / CentOS — معماری `amd64` یا `arm64`) اجرا کنید:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/Nima786/portbridge-releases/main/install.sh)
```

پس از نصب، منوی تعاملی باز می‌شود و می‌توانید:
- **پنل وب (Web Panel)** را روی سرور اصلی فعال کنید و بقیه سرورها را از داخل مرورگر اضافه و مدیریت کنید، یا
- مستقیماً از طریق منوی ترمینال (`portbridge-menu`) تانل بسازید.

> **آپدیت:** اجرای مجدد همین دستور یا استفاده از دکمه **Update Everything** داخل پنل وب، سرورها را بدون قطع تنظیمات به آخرین نسخه به‌روزرسانی می‌کند.

---

### 💎 مقایسه نسخه رایگان و حرفه‌ای

| قابلیت | نسخه رایگان (Free) | نسخه حرفه‌ای (Pro) | نسخه نمایندگی / دائمی (Agency / Lifetime) |
|---|:---:|:---:|:---:|
| تعداد سرورها | تا **۲ سرور** (۱ ایران + ۱ خارج) | تا **۲۰ سرور** | **نامحدود** |
| تعداد تانل‌ها | تا **۲ تانل** | **نامحدود** | **نامحدود** |
| پنل وب، مانیتورینگ زنده، تست سرعت، BBR و فایروال | ✅ | ✅ | ✅ |
| ابزار **Find Best Tunnel Mode** و اسکن SNI | ✅ | ✅ | ✅ |
| آزمایشگاه **Direct Config Lab** و ارسال یک‌کلیکی به **3X-UI** | — | ✅ | ✅ |
| پروکسی وب تلگرام (`tg://webproxy` روی CF / Bunny / TLS) | — | ✅ | ✅ |
| سیستم **Auto-Heal** و Failover هوشمند | — | ✅ | ✅ |
| مدیریت **Cloudflare / Bunny / Fastly CDN** و اسکنر Clean-IP | — | ✅ | ✅ |
| سهمیه ترافیک و محافظ ضد سوءاستفاده (**Quotas & Abuse Guard**) | — | ✅ | ✅ |

#### نحوه فعال‌سازی لایسنس (کاملاً آفلاین)
1. در پنل وب وارد بخش **<span dir="ltr">Settings → License &amp; Plan</span>** شوید و **Panel ID** خود (به شکل `PB-XXXX-XXXX-XXXX`) را کپی کنید.
2. وارد ربات رسمی **<span dir="ltr">[@portbridge_bot](https://t.me/portbridge_bot)</span>** شوید، دکمه پورتال را بزنید و درخواست لایسنس ثبت کنید.
3. کلید امضاشده (`PB1....`) را در پنل وارد و فعال کنید.

> 🔒 **تضمین پایداری:** بررسی لایسنس با امضای دیجیتال Ed25519 و **به‌صورت کاملاً آفلاین** روی پنل انجام می‌شود. در زمان اختلال یا قطعی اینترنت بین‌الملل، هیچ تانل فعالی هرگز متوقف یا محدود نمی‌شود و در صورت تغییر VPS می‌توانید از داخل ربات درخواست انتقال لایسنس به سرور جدید بدهید.

</div>

---

## 🇬🇧 English Overview

**PortBridge** is an all-in-one Linux reverse & direct tunneling platform written in Go, designed for unreliable or heavily filtered networks. It combines a single-binary tunnel engine, a centralized multi-server Web Panel, an isolated Direct Config Lab with 1-click 3X-UI deployment, a native Telegram WebProxy (`tg://webproxy`), and integrated Cloudflare / Bunny / Fastly CDN management.

### Key Capabilities
- **Centralized Web Panel & Fleet Management:** Add Relay & Foreign servers over SSH or join tickets (including offline bundle bootstrap for servers without GitHub access), monitor live CPU/RAM/bandwidth/unique IPs, configure automatic Let's Encrypt SSL + secret login path, and run **1-click fleet-wide updates**.
- **Anti-Censorship Tunnel Engine (Direct & Reverse):** Fake TLS website disguise, WebSocket / XHTTP / gRPC / HTTP/3, loss-resistant KCP+FEC, WebRTC, Asymmetric dual-path, PROXY protocol real client IPs, Multi-Hop chains, and **Find Best Tunnel Mode** automated probing.
- **Smart Auto-Heal & Failover:** Continuously verifies real end-to-end data flow and fails over automatically to backup CDN or secondary routes when a link stalls.
- **Direct Config Lab & 1-Click 3X-UI Push:** Spins up an isolated temporary Xray test lab (VLESS Reality, XHTTP, WS, gRPC, TLS Fragmentation, Cloudflare / Bunny / Fastly CDN) with a zero-login Guest Test Portal, then pushes the winning config directly into 3X-UI in one click.
- **Native Telegram WebProxy (`tg://webproxy`):** Provision official Telegram web proxies over Bunny CDN, Cloudflare CDN (with automatic Origin Rules even when port `443` is busy), or Direct TLS, complete with shareable links, QR codes, and live secret rotation.
- **CDN Managers & Local ISP Clean-IP Scanner:** Manage Cloudflare DNS, Bunny Pull Zones, and Fastly VCL services (with AES-256-GCM encrypted API keys) plus standalone cross-platform `portbridge-scan` binaries (Windows, macOS, Linux) to benchmark real edge IPs from local home/mobile ISPs.
- **Kernel Tuning, Firewall & Quotas:** 1-click BBR/sysctl tuning, automated `iptables` port locking, traffic quotas, per-IP abuse guard, encrypted panel backups, and Telegram alerts.

### Quick Install

Run as `root` on any 64-bit Linux (`amd64` or `arm64`) server with `systemd`:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/Nima786/portbridge-releases/main/install.sh)
```

Re-running the same command checks for updates (or opens `portbridge-menu` if already up to date).

### Detailed Guides
- [Link types & disguises](docs/link-types.md)
- [Routes, IPv6, GRE & CDN failover](docs/routes.md)
- [Ports & firewall](docs/ports.md)
- [Real client addresses (PROXY protocol)](docs/real-address.md)
- [Performance & speed testing](docs/performance.md)
- [Management agent](docs/management-agent.md)
- [Web panel](docs/web-panel.md)
- [Dedicated subscription delivery & backup mirrors](docs/subscription-mirrors.md)
- [Architecture & security](docs/how-it-works.md)

### Licensing
- **Free Tier:** Up to **2 servers** and **2 tunnels**, including **Find Best Tunnel Mode**, Speedtest, BBR Tuning, Firewall Shield, and monitoring — free forever.
- **Pro / Agency / Lifetime:** Unlock unlimited tunnels, 20 to unlimited servers, Direct Config Lab + 3X-UI Push, Telegram WebProxy, Auto-Heal, Cloudflare/Bunny/Fastly CDN Managers, and Traffic Quotas via **[@portbridge_bot](https://t.me/portbridge_bot)**.
- Verification is **100% offline** (Ed25519 signed keys); active tunnels never stop during outages, and moving your license to a new VPS is supported directly inside **[@portbridge_bot](https://t.me/portbridge_bot)**.

Proprietary — All Rights Reserved. See [LICENSE](LICENSE).
