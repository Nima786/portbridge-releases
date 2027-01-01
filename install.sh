#!/usr/bin/env bash
#
# PortBridge installer.
#
#   bash <(curl -fsSL https://raw.githubusercontent.com/Nima786/portbridge-releases/main/install.sh)
#
# Downloads the prebuilt engine for this machine and installs PortBridge.
# On servers with restricted outbound access, pass --from-dir with an unpacked
# release archive (the web panel does this automatically when adding servers).

set -uo pipefail

# Everything below is one group, which the shell reads to its closing brace
# before it runs any of it. Run as "curl ... | bash", a download cut off half
# way then fails to parse and does nothing, instead of running the part that
# arrived (which could be the middle of an install).
{

REPO=Nima786/portbridge-releases
BIN=/usr/local/bin/portbridge
FIREWALL=/usr/local/bin/portbridge-firewall
TUNE=/usr/local/bin/portbridge-tune
UNIT=/etc/systemd/system/portbridge@.service
AGENT_UNIT=/etc/systemd/system/portbridge-agent.service
PANEL_UNIT=/etc/systemd/system/portbridge-panel.service
# A copy of this installer, kept so the web panel can install PortBridge on the
# servers it adds from what is on this one, without needing GitHub.
SHARE_DIR=/usr/local/share/portbridge
CONF_DIR=/etc/portbridge/tunnels

if [ -t 1 ]; then
    B=$'\033[1m'; DIM=$'\033[2m'; R=$'\033[0m'
    RED=$'\033[31m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'
else
    B=''; DIM=''; R=''; RED=''; GREEN=''; YELLOW=''
fi
say()  { printf '%s\n' "$*"; }
ok()   { printf '%s\n' "${GREEN}$*${R}"; }
warn() { printf '%s\n' "${YELLOW}$*${R}"; }
die()  { printf '%s\n' "${RED}$*${R}" >&2; exit 1; }
step() { printf '\n%s\n' "${B}==> $*${R}"; }

if [ "$(id -u)" -ne 0 ]; then
    if command -v sudo >/dev/null 2>&1; then
        warn "Not running as root (${USER:-$(id -un)}); switching to root with sudo..."
        # Resolve relative --from-dir paths before sudo runs so working directory changes cannot break them.
        FROM_ABS=""
        REWRITTEN_ARGS=()
        while [ $# -gt 0 ]; do
            case "$1" in
                --from-dir)
                    REWRITTEN_ARGS+=("$1")
                    if [ $# -ge 2 ]; then
                        shift
                        if [ -d "$1" ] && abs=$(cd -- "$1" 2>/dev/null && pwd); then
                            FROM_ABS=$abs
                            REWRITTEN_ARGS+=("$abs")
                        else
                            REWRITTEN_ARGS+=("$1")
                        fi
                    fi
                    ;;
                --from-dir=*)
                    val=${1#--from-dir=}
                    if [ -d "$val" ] && abs=$(cd -- "$val" 2>/dev/null && pwd); then
                        FROM_ABS=$abs
                        REWRITTEN_ARGS+=("--from-dir=$abs")
                    else
                        REWRITTEN_ARGS+=("$1")
                    fi
                    ;;
                *) REWRITTEN_ARGS+=("$1") ;;
            esac
            shift
        done
        SUDO_PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"
        SELF_SRC=${BASH_SOURCE[0]-}
        if [ -n "$SELF_SRC" ] && [ -f "$SELF_SRC" ]; then
            SELF_DIR=$(cd -- "$(dirname "$SELF_SRC")" && pwd)
            if [ "${#REWRITTEN_ARGS[@]}" -gt 0 ]; then
                exec sudo -H env "PATH=$SUDO_PATH" bash "$SELF_DIR/$(basename "$SELF_SRC")" "${REWRITTEN_ARGS[@]}"
            else
                exec sudo -H env "PATH=$SUDO_PATH" bash "$SELF_DIR/$(basename "$SELF_SRC")"
            fi
        elif [ -n "$FROM_ABS" ] && [ -f "$FROM_ABS/install.sh" ] && [ ! -L "$FROM_ABS/install.sh" ]; then
            exec sudo -H env "PATH=$SUDO_PATH" bash "$FROM_ABS/install.sh" "${REWRITTEN_ARGS[@]}"
        else
            if [ "${#REWRITTEN_ARGS[@]}" -gt 0 ]; then
                # shellcheck disable=SC2016
                exec sudo -H env "PATH=$SUDO_PATH" bash -c 's=$(mktemp) || exit 1; trap '\''rm -f "$s"'\'' EXIT; curl -fsSL "https://raw.githubusercontent.com/$1/main/install.sh" -o "$s" || exit 1; [ -s "$s" ] || exit 1; shift; bash "$s" "$@"' _ "$REPO" "${REWRITTEN_ARGS[@]}"
            else
                # shellcheck disable=SC2016
                exec sudo -H env "PATH=$SUDO_PATH" bash -c 's=$(mktemp) || exit 1; trap '\''rm -f "$s"'\'' EXIT; curl -fsSL "https://raw.githubusercontent.com/$1/main/install.sh" -o "$s" || exit 1; [ -s "$s" ] || exit 1; bash "$s"' _ "$REPO"
            fi
        fi
    fi
    die "Please run this as root (try: sudo -i)."
fi

FORCE=no
VERSION_ASKED=""
FROM_DIR=""
UNINSTALL_MODE=""
while [ $# -gt 0 ]; do
    case "$1" in
        --force | --reinstall) FORCE=yes ;;
        --no-menu) ;;
        --uninstall | --purge) UNINSTALL_MODE=purge ;;
        --uninstall-panel | --remove-panel) UNINSTALL_MODE=panel ;;
        --from-dir)
            [ $# -ge 2 ] || die "--from-dir needs a directory"
            FROM_DIR=$2
            shift
            ;;
        --from-dir=*) FROM_DIR=${1#--from-dir=} ;;
        --version)
            [ $# -ge 2 ] || die "--version needs a value, for example --version v0.4.6"
            VERSION_ASKED=$2
            shift
            ;;
        --version=*) VERSION_ASKED=${1#--version=} ;;
        -h | --help)
            cat <<'EOF'
Installs, updates, or uninstalls PortBridge.

Running it again is also how you update: it checks for a newer version and
installs it if available.

  --force            reinstall even if it is already up to date
  --version vX.Y.Z   install that release instead of the latest
  --from-dir DIR     install the copy already unpacked in DIR, without
                     downloading anything (the web panel uses this)
  --uninstall        completely remove PortBridge (panel, agent, tunnels,
                     firewall rules, tuning, services, and binaries)
  --uninstall-panel  remove only the web panel (keeps tunnels and agent)
EOF
            exit 0
            ;;
        *) die "Unknown option: $1. Try --help." ;;
    esac
    shift
done

pb_read_conf_port() {
    local file=$1 key=$2 val port
    [ -f "$file" ] || return 0
    val=$(sed -nE "s/^[[:space:]]*${key}[[:space:]]*=[[:space:]]*[\"']?([^\"'#]*)[\"']?[[:space:]]*$/\1/p" "$file" | tail -1 | sed -E 's/[[:space:]]+$//')
    [ -n "$val" ] || return 0
    port=${val##*:}
    case "$port" in
        '' | *[!0-9]*) return 0 ;;
    esac
    port=$((10#$port))
    if [ "$port" -ge 1 ] && [ "$port" -le 65535 ]; then
        printf '%s\n' "$port"
    fi
}

pb_delete_tagged_rules() {
    local tool chain line rule pattern keep_list skip_port matched_keep
    pattern=$1
    keep_list=${2-}
    for tool in iptables ip6tables; do
        command -v "$tool" >/dev/null 2>&1 || continue
        for chain in INPUT OUTPUT FORWARD; do
            while IFS= read -r line; do
                case "$line" in
                    "-A $chain "*) ;;
                    *) continue ;;
                esac
                matched_keep=no
                for skip_port in $keep_list; do
                    case "$line" in
                        *"--comment \"portbridge-panel:${skip_port}\""* | *"--comment portbridge-panel:${skip_port} "* | *"--comment portbridge-panel:${skip_port}")
                            matched_keep=yes
                            break
                            ;;
                    esac
                done
                [ "$matched_keep" = yes ] && continue
                rule=${line/-A/-D}
                rule=${rule//\"/}
                # shellcheck disable=SC2086 # rule words must split for iptables -D
                "$tool" -w 5 $rule 2>/dev/null || "$tool" $rule 2>/dev/null || true
            done < <("$tool" -w 5 -S "$chain" 2>/dev/null | grep -E -- "$pattern" || true)
        done
    done
}

pb_close_port_if_safe() {
    local port=$1 keep_list=$2 tool tries
    case "$port" in
        '' | *[!0-9]* | 22 | 80 | 443) return 0 ;;
    esac
    case " $keep_list " in
        *" $port "*) return 0 ;;
    esac
    if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -qi 'Status: active'; then
        ufw delete allow "${port}/tcp" >/dev/null 2>&1 || true
    fi
    if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
        # Update runtime and permanent rules directly without --reload so live
        # runtime-only DirectVPN/TGProxy/SubMirror rules are never dropped.
        firewall-cmd --remove-port="${port}/tcp" >/dev/null 2>&1 || true
        firewall-cmd --permanent --remove-port="${port}/tcp" >/dev/null 2>&1 || true
    fi
    for tool in iptables ip6tables; do
        command -v "$tool" >/dev/null 2>&1 || continue
        tries=0
        while [ "$tries" -lt 4 ]; do
            tries=$((tries + 1))
            "$tool" -w 5 -D INPUT -p tcp --dport "$port" -j ACCEPT >/dev/null 2>&1 || break
        done
    done
}

run_uninstall() {
    local mode=$1 panel_port reseller_port agent_port keep_ports="" t_conf t_name u
    panel_port=$(pb_read_conf_port /etc/portbridge/panel/panel.conf listen)
    reseller_port=$(pb_read_conf_port /etc/portbridge/panel/panel.conf reseller_port)
    agent_port=$(pb_read_conf_port /etc/portbridge/agent.conf listen)

    if [ "$mode" = panel ]; then
        step "Removing PortBridge Web Panel (keeping tunnels and agent)"
        if [ -d /run/systemd/system ]; then
            systemctl disable --now portbridge-panel.service >/dev/null 2>&1 || true
        fi
        [ -n "$agent_port" ] && keep_ports="$keep_ports $agent_port"
        for t_conf in "$CONF_DIR"/*.conf; do
            [ -f "$t_conf" ] || continue
            keep_ports="$keep_ports $(pb_read_conf_port "$t_conf" tunnel_addr) $(pb_read_conf_port "$t_conf" listen_addr) $(pb_read_conf_port "$t_conf" asym_down_port)"
        done
        pb_delete_tagged_rules '--comment "?(portbridge-panel:|portbridge-dvpn-panel:|portbridge-tgproxy-panel:|portbridge-probe-panel:|portbridge-explore-panel)' "$keep_ports"
        pb_close_port_if_safe "$panel_port" "$keep_ports"
        pb_close_port_if_safe "$reseller_port" "$keep_ports"
        rm -f "$PANEL_UNIT"
        rm -rf "${PANEL_UNIT}.d" /etc/portbridge/panel /var/lib/portbridge/directvpn/panel /var/lib/portbridge/tgproxy/panel /var/lib/portbridge/probefw/panel
        if [ -d /run/systemd/system ]; then
            systemctl daemon-reload >/dev/null 2>&1 || true
            systemctl reset-failed >/dev/null 2>&1 || true
        fi
        ok "PortBridge Web Panel has been removed. Tunnels and management agent were not touched."
        exit 0
    fi

    step "Completely removing PortBridge from this server"
    if [ -x "$BIN" ]; then
        "$BIN" panel uninstall --purge >/dev/null 2>&1 || true
    fi
    if [ -d /run/systemd/system ]; then
        systemctl disable --now portbridge-panel.service >/dev/null 2>&1 || true
        systemctl disable --now portbridge-agent.service >/dev/null 2>&1 || true
        for t_conf in "$CONF_DIR"/*.conf; do
            [ -f "$t_conf" ] || continue
            t_name=$(basename "$t_conf" .conf)
            systemctl disable --now "portbridge@${t_name}.service" >/dev/null 2>&1 || true
            [ -x "$FIREWALL" ] && "$FIREWALL" remove "$t_name" >/dev/null 2>&1 || true
        done
        while IFS= read -r u; do
            [ -n "$u" ] || continue
            systemctl disable --now "$u" >/dev/null 2>&1 || true
        done < <(systemctl list-units --all --no-legend --plain 'portbridge@*.service' 2>/dev/null | awk '{print $1}' || true)
    fi
    if [ -x "$FIREWALL" ]; then
        "$FIREWALL" abuse-off >/dev/null 2>&1 || true
        "$FIREWALL" sweep all >/dev/null 2>&1 || true
    fi
    pb_delete_tagged_rules '--comment "?(portbridge:|portbridge-panel:|portbridge-dvpn-|portbridge-tgproxy-|portbridge-probe-|portbridge-explore-|portbridge-gre:|portbridge-sit:|portbridge-abuse:)'
    if command -v nft >/dev/null 2>&1; then
        nft delete table inet portbridge >/dev/null 2>&1 || true
    fi
    pb_close_port_if_safe "$panel_port" ""
    pb_close_port_if_safe "$reseller_port" ""
    pb_close_port_if_safe "$agent_port" ""
    if [ -x "$TUNE" ]; then
        "$TUNE" undo >/dev/null 2>&1 || true
    fi
    rm -f "$UNIT" "$AGENT_UNIT" "$PANEL_UNIT" /etc/systemd/system/multi-user.target.wants/portbridge*
    rm -rf "${UNIT}.d" "${AGENT_UNIT}.d" "${PANEL_UNIT}.d"
    if [ -d /run/systemd/system ]; then
        systemctl daemon-reload >/dev/null 2>&1 || true
        systemctl reset-failed >/dev/null 2>&1 || true
    fi
    rm -rf /etc/portbridge /var/lib/portbridge "$SHARE_DIR" /run/portbridge /run/portbridge-lab
    rm -f "$BIN" /usr/local/bin/portbridge-menu "$FIREWALL" "$TUNE"
    ok "PortBridge has been completely removed from this server."
    exit 0
}

if [ -n "$UNINSTALL_MODE" ]; then
    run_uninstall "$UNINSTALL_MODE"
fi
valid_tag() {
    local tag=$1
    case "$tag" in
        v[0-9]*.[0-9]*.[0-9]*) ;;
        *) return 1 ;;
    esac
    case "$tag" in
        *[!a-zA-Z0-9.+-]*) return 1 ;;
    esac
    return 0
}

if [ -n "$VERSION_ASKED" ]; then
    valid_tag "$VERSION_ASKED" || die "A version looks like v0.4.6, not '$VERSION_ASKED'."
    FORCE=yes
fi
if [ -n "$FROM_DIR" ]; then
    [ -n "$VERSION_ASKED" ] && die "--from-dir and --version cannot be used together."
    if [ ! -f "$FROM_DIR/portbridge" ] || [ -L "$FROM_DIR/portbridge" ]; then
        die "$FROM_DIR does not hold a copy of PortBridge."
    fi
fi

# ------------------------------------------------------------------ environment

step "Checking this server"

[ -d /run/systemd/system ] || die "This needs systemd, which this server does not appear to use."

case "$(uname -s)" in
    Linux) ;;
    *) die "PortBridge runs on Linux only." ;;
esac

case "$(uname -m)" in
    x86_64 | amd64) ARCH=amd64 ;;
    aarch64 | arm64) ARCH=arm64 ;;
    *) die "Unsupported processor type: $(uname -m). Only 64-bit Intel and ARM are built." ;;
esac
say "  Linux, $ARCH, systemd present"

NEEDED="curl tar"
# Nothing is downloaded when the copy is already here.
[ -n "$FROM_DIR" ] && NEEDED=""
for t in $NEEDED; do
    command -v "$t" >/dev/null 2>&1 || MISSING="${MISSING-} $t"
done
if [ -n "${MISSING-}" ]; then
    say "  Installing:${MISSING}"
    if command -v apt-get >/dev/null 2>&1; then
        apt-get update -qq || true
        # shellcheck disable=SC2086
        apt-get install -y -qq $MISSING || die "Could not install:${MISSING}"
    elif command -v dnf >/dev/null 2>&1; then
        # shellcheck disable=SC2086
        dnf install -y -q $MISSING || die "Could not install:${MISSING}"
    elif command -v yum >/dev/null 2>&1; then
        # shellcheck disable=SC2086
        yum install -y -q $MISSING || die "Could not install:${MISSING}"
    else
        die "Please install${MISSING} and run this again."
    fi
fi

command -v iptables >/dev/null 2>&1 || warn "  iptables is missing, so tunnel ports cannot be locked down. Install it to enable that."

# ------------------------------------------------------------------- get engine

TMP=$(mktemp -d) || die "Could not create a temporary working directory."
STAGE="$TMP/stage"
mkdir -p "$STAGE"
BIN_DIR=$(dirname "$BIN")
STAGE_EXEC=""
cleanup() {
    rm -rf "$TMP"
    if [ -n "$STAGE_EXEC" ] && [ "$STAGE_EXEC" != "$STAGE" ]; then
        rm -rf "$STAGE_EXEC"
    fi
}
trap cleanup EXIT
mkdir -p "$BIN_DIR" 2>/dev/null || true
if STAGE_EXEC=$(mktemp -d "$BIN_DIR/.portbridge-stage.XXXXXX" 2>/dev/null); then
    chmod 700 "$STAGE_EXEC"
elif mkdir -p /var/lib/portbridge 2>/dev/null && STAGE_EXEC=$(mktemp -d /var/lib/portbridge/.portbridge-stage.XXXXXX 2>/dev/null); then
    chmod 700 "$STAGE_EXEC"
else
    STAGE_EXEC="$STAGE"
fi

stage_exec_bin() {
    local src=$1
    cp "$src" "$STAGE_EXEC/portbridge" || return 1
    chmod 755 "$STAGE_EXEC/portbridge" || return 1
    return 0
}

latest_tag() {
    local eff="" tag=""
    if command -v curl >/dev/null 2>&1; then
        eff=$(curl -fsSLI --max-time 15 -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest" 2>/dev/null || true)
    elif command -v wget >/dev/null 2>&1; then
        eff=$(wget --max-redirect=0 --timeout=15 -S --spider "https://github.com/$REPO/releases/latest" 2>&1 |
            sed -nE 's/^[[:space:]]*[Ll]ocation:[[:space:]]*([^[:space:]]+).*/\1/p' | tail -1 || true)
    fi
    eff=${eff%$'\r'}
    eff=${eff%%[?#]*}
    eff=${eff%/}
    tag=${eff##*/}
    if valid_tag "$tag"; then
        printf '%s\n' "$tag"
    fi
}

# fetch_release <tag> - downloads the prebuilt archive and checks it against the
# checksums published with the release before anything in it is trusted.
# Returns 1 when the release could not be downloaded at all, and 2 when it was
# downloaded but could not be verified.
fetch_release() {
    local tag=$1 name url want got
    [ -n "$tag" ] || return 1
    name="portbridge_${tag#v}_linux_${ARCH}.tar.gz"
    url="https://github.com/$REPO/releases/download/$tag"
    curl -fsSL --max-time 120 -o "$TMP/pb.tar.gz" "$url/$name" || return 1
    if ! curl -fsSL --max-time 30 -o "$TMP/checksums.txt" "$url/checksums.txt"; then
        warn "  Could not get the release's checksums, so the download cannot be verified."
        return 2
    fi
    want=$(awk -v n="./$name" -v m="$name" '$2 == n || $2 == m {print $1; exit}' "$TMP/checksums.txt")
    got=$(sha256sum "$TMP/pb.tar.gz" | awk '{print $1}')
    if [ -z "$want" ] || [ "$want" != "$got" ]; then
        warn "  The download does not match its published checksum. Not using it."
        return 2
    fi
    mkdir -p "$TMP/rel"
    tar -xzf "$TMP/pb.tar.gz" -C "$TMP/rel" || return 1
    [ -f "$TMP/rel/portbridge" ] || return 1
    return 0
}

copy_from_dir_file() {
    local rel=$1 required=$2 src dst
    src="$FROM_DIR/$rel"
    dst="$TMP/rel/$rel"
    if [ -L "$src" ]; then
        warn "  Refusing symlinked release file: $src"
        return 1
    fi
    if [ ! -f "$src" ]; then
        [ "$required" = yes ] && return 1
        return 0
    fi
    mkdir -p "$(dirname "$dst")" || return 1
    cp "$src" "$dst" || return 1
    return 0
}

# use_from_dir - takes the copy the web panel (or a person) unpacked already.
use_from_dir() {
    local f
    mkdir -p "$TMP/rel/scripts" "$TMP/rel/packaging" || return 1
    if [ -L "$FROM_DIR/scripts" ] || [ -L "$FROM_DIR/packaging" ]; then
        warn "  Refusing symlinked release directory in $FROM_DIR"
        return 1
    fi
    for f in portbridge scripts/portbridge-firewall scripts/portbridge-tune packaging/portbridge@.service; do
        copy_from_dir_file "$f" yes || return 1
    done
    for f in packaging/portbridge-agent.service packaging/portbridge-panel.service install.sh; do
        copy_from_dir_file "$f" no || return 1
    done
    chmod 755 "$TMP/rel/portbridge" || return 1
    return 0
}

INSTALLED=""
if [ -x "$BIN" ] && [ -f "$UNIT" ]; then
    INSTALLED=$("$BIN" version 2>/dev/null)
fi

WANTED=$VERSION_ASKED
if [ -n "$FROM_DIR" ]; then
    stage_exec_bin "$FROM_DIR/portbridge" || die "Could not stage the copy in $FROM_DIR, so nothing was changed."
    WANTED=$("$STAGE_EXEC/portbridge" version 2>/dev/null)
    [ -n "$WANTED" ] || die "The copy in $FROM_DIR does not run on this server, so nothing was changed."
    if [ "$WANTED" = "$INSTALLED" ] && [ "$FORCE" = no ]; then
        ok "  PortBridge $INSTALLED is already installed."
        exit 0
    fi
elif [ -z "$WANTED" ] && [ -n "$INSTALLED" ] && [ "$FORCE" = no ]; then
    step "Checking for a newer version"
    WANTED=$(latest_tag)
    if [ -z "$WANTED" ]; then
        say "  Cannot reach GitHub right now, so keeping what is already here ($INSTALLED)"
        exit 0
    fi
    if [ "$WANTED" = "$INSTALLED" ]; then
        ok "  PortBridge $INSTALLED is already installed and up to date."
        exit 0
    fi
    say "  You have $INSTALLED, and $WANTED is available. Updating."
fi

step "Fetching PortBridge"
[ -n "$WANTED" ] || WANTED=$(latest_tag)
[ -n "$WANTED" ] || die "Could not find out which version is the latest. This server may not be able to reach GitHub.
Try again later, or name a version yourself with --version vX.Y.Z"
say "  Release $WANTED"
if [ -n "$FROM_DIR" ]; then
    use_from_dir || die "Could not use the copy in $FROM_DIR."
    ok "  Using the copy that was sent here"
else
    fetch_release "$WANTED"
    fetched=$?
    if [ "$fetched" -eq 0 ]; then
        ok "  Downloaded a prebuilt copy, checksum verified"
    elif [ "$fetched" -eq 2 ]; then
        die "PortBridge $WANTED was downloaded but could not be verified, so it was not installed.
Nothing on this server was changed. Try again later; if it keeps happening,
the download may be being tampered with on the way."
    else
        die "Could not download PortBridge $WANTED for linux/$ARCH.
This server may not be able to reach GitHub. Options:
  - add this server from the PortBridge web panel (it installs offline from its own copy), or
  - unpack portbridge_${WANTED#v}_linux_${ARCH}.tar.gz on this server and run: bash install.sh --from-dir <dir>"
    fi
fi

# ------------------------------------------------------------------- stage it all
#
# Everything is gathered and checked before anything on this server is replaced,
# so a failure half way never leaves a new engine next to an old menu.

step "Checking what was downloaded"

for s in portbridge-firewall portbridge-tune; do
    [ -f "$TMP/rel/scripts/$s" ] || die "The download is missing $s."
    bash -n "$TMP/rel/scripts/$s" || die "$s did not pass a syntax check, so it will not be installed."
    cp "$TMP/rel/scripts/$s" "$STAGE/$s"
done
[ -f "$TMP/rel/packaging/portbridge@.service" ] || die "The download is missing the service template."
cp "$TMP/rel/packaging/portbridge@.service" "$STAGE/portbridge@.service"
[ -f "$TMP/rel/packaging/portbridge-agent.service" ] && cp "$TMP/rel/packaging/portbridge-agent.service" "$STAGE/portbridge-agent.service"
[ -f "$TMP/rel/packaging/portbridge-panel.service" ] && cp "$TMP/rel/packaging/portbridge-panel.service" "$STAGE/portbridge-panel.service"
if [ -f "$TMP/rel/install.sh" ]; then
    bash -n "$TMP/rel/install.sh" || die "install.sh did not pass a syntax check, so it will not be installed."
    cp "$TMP/rel/install.sh" "$STAGE/install.sh"
fi
stage_exec_bin "$TMP/rel/portbridge" || die "Could not stage the new engine, so nothing was changed."
VERIFIED_VER=$("$STAGE_EXEC/portbridge" version 2>/dev/null) || die "The new engine does not run on this server, so nothing was changed."
[ -n "$VERIFIED_VER" ] || die "The new engine does not run on this server, so nothing was changed."
say "  Engine $VERIFIED_VER, scripts and service files look sound"

step "Installing"

# Tunnels only need restarting when the engine itself changes. When it is the
# same, as when only the menu or the service files are refreshed, they are left
# running.
ENGINE_CHANGED=yes
if [ -f "$BIN" ] && [ "$(sha256sum "$BIN" | awk '{print $1}')" = "$(sha256sum "$STAGE_EXEC/portbridge" | awk '{print $1}')" ]; then
    ENGINE_CHANGED=no
fi

install_atomic() {
    local mode=$1 src=$2 dst=$3 dir tmp
    dir=$(dirname "$dst")
    mkdir -p "$dir" || return 1
    tmp="$dst.new.$$"
    if install -m "$mode" "$src" "$tmp" && mv -f "$tmp" "$dst"; then
        return 0
    fi
    rm -f "$tmp"
    return 1
}

mkdir -p "$BIN_DIR" "$(dirname "$UNIT")"
install_atomic 755 "$STAGE_EXEC/portbridge" "$BIN" || die "Could not install $BIN (is the disk full?). Run this again once that is fixed."
rm -f /usr/local/bin/portbridge-menu
install_atomic 755 "$STAGE/portbridge-firewall" "$FIREWALL" || die "Could not install $FIREWALL. Run this again once that is fixed."
install_atomic 755 "$STAGE/portbridge-tune" "$TUNE" || die "Could not install $TUNE. Run this again once that is fixed."
install_atomic 644 "$STAGE/portbridge@.service" "$UNIT" || die "Could not install $UNIT. Run this again once that is fixed."
if [ -f "$STAGE/portbridge-agent.service" ]; then
    install_atomic 644 "$STAGE/portbridge-agent.service" "$AGENT_UNIT" || die "Could not install $AGENT_UNIT."
fi
if [ -f "$STAGE/portbridge-panel.service" ]; then
    install_atomic 644 "$STAGE/portbridge-panel.service" "$PANEL_UNIT" || die "Could not install $PANEL_UNIT."
fi
if [ -f "$STAGE/install.sh" ]; then
    install_atomic 755 "$STAGE/install.sh" "$SHARE_DIR/install.sh" || warn "  Could not keep a copy of the installer in $SHARE_DIR."
fi

mkdir -p "$CONF_DIR" /etc/portbridge/agents /run/portbridge
chmod 700 /etc/portbridge "$CONF_DIR" /etc/portbridge/agents
systemctl daemon-reload

# Tunnels made by an older version may have no firewall setting at all, which
# means "on": their port is locked to the other server's address. That is the
# safe default, but it is a change for anyone whose link arrives from somewhere
# else, a CDN for instance, so it is pointed out rather than left to be found.
NOFIREWALL=""
for f in "$CONF_DIR"/*.conf; do
    [ -e "$f" ] || continue
    grep -qE '^[[:space:]]*firewall[[:space:]]*=' "$f" || NOFIREWALL="$NOFIREWALL $(basename "$f" .conf)"
done

# Existing tunnels keep working across an upgrade; restart them concurrently on the new engine.
step "Finishing up"
active_units=()
if [ "$ENGINE_CHANGED" = yes ]; then
    for f in "$CONF_DIR"/*.conf; do
        [ -e "$f" ] || continue
        n=$(basename "$f" .conf)
        if systemctl is-active "portbridge@$n.service" >/dev/null 2>&1; then
            active_units+=("portbridge@$n.service")
        fi
    done
    if [ "${#active_units[@]}" -gt 0 ]; then
        if systemctl restart "${active_units[@]}"; then
            say "  Restarted ${#active_units[@]} existing tunnel(s) on the new version"
        else
            warn "  Some existing tunnels could not be restarted cleanly; check: systemctl status 'portbridge@*'"
        fi
    fi
else
    say "  The engine is unchanged, so the tunnels were left running"
fi

if systemctl is-active portbridge-agent.service >/dev/null 2>&1; then
    systemctl restart portbridge-agent.service && say "  Restarted management agent on the new version"
fi
if systemctl is-active portbridge-panel.service >/dev/null 2>&1; then
    systemctl restart portbridge-panel.service && say "  Restarted the web panel on the new version"
fi

if [ -n "$NOFIREWALL" ]; then
    warn ""
    warn "  These tunnels had no firewall setting, so their port is now limited to the other"
    warn "  server's address:${NOFIREWALL}"
    warn "  If any of them is reached through a CDN, turn its firewall off in the web panel."
fi

ok "
PortBridge is installed."
say "
Manage servers, tunnels, and VPN configs from the Web Panel:
  ${B}portbridge panel setup${R}   ${DIM}(first-time panel setup on your management server)${R}
  ${B}portbridge panel status${R}  ${DIM}(show web panel URL & status)${R}
"

}
