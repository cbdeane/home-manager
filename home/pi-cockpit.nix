{ config, pkgs, lib, ... }:

let
  cockpitPackages = pkgs.callPackage ../pkgs/pi-cockpit.nix { };
  mcpPackages = pkgs.callPackage ../pkgs/mcp.nix { };
  pi = cockpitPackages.pi-coding-agent;
  playwrightMcp = cockpitPackages.playwright-mcp;
  browserInitScript = pkgs.writeText "pi-public-browser-init.js" (builtins.readFile ./pi-cockpit/browser-init.js);
  # Keep relative extension imports in one store directory, rather than
  # separately generated file symlinks whose real paths lose their siblings.
  openrigMonitor = pkgs.runCommand "pi-openrig-monitor" { } ''
    mkdir -p "$out"
    install -m 0644 ${./pi-cockpit/openrig-monitor/core.ts} "$out/core.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/approval.ts} "$out/approval.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/approval-io.ts} "$out/approval-io.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/answer.ts} "$out/answer.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/answer-io.ts} "$out/answer-io.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/answer-choices.ts} "$out/answer-choices.ts"
    install -m 0644 ${./pi-cockpit/openrig-monitor/index.ts} "$out/index.ts"
    substituteInPlace "$out/index.ts" \
      --replace-fail '@SSH@' '${pkgs.openssh}/bin/ssh' \
      --replace-fail '@NOTIFY_SEND@' '${pkgs.libnotify}/bin/notify-send'
  '';
  piCockpit = pkgs.writeShellApplication {
    name = "pi-cockpit";
    runtimeInputs = [ pi ];
    text = ''
      export PI_CODING_AGENT_DIR="${config.home.homeDirectory}/.config/pi-cockpit"
      exec pi "$@"
    '';
  };
  publicBrowserMcp = pkgs.writeShellApplication {
    name = "pi-public-browser-mcp";
    runtimeInputs = [ pkgs.bubblewrap pkgs.netcat-openbsd pkgs.squid ];
    text = ''
      state="${config.home.homeDirectory}/.local/state/pi-cockpit/browser"
      install -d -m 0700 "$state"

      runtime="$(mktemp -d "''${XDG_RUNTIME_DIR:-/tmp}/pi-public-browser.XXXXXX")"
      proxy_pid=""
      cleanup() {
        if [ -n "$proxy_pid" ]; then
          # Squid's graceful shutdown can wait for active client connections;
          # this private proxy has no state worth retaining after its browser.
          kill -KILL "$proxy_pid" 2>/dev/null || true
          wait "$proxy_pid" 2>/dev/null || true
        fi
        rm -rf "$runtime"
      }
      trap cleanup EXIT HUP INT TERM

      # Squid evaluates dst ACLs after resolving the requested host, so these
      # rules also cover hostnames (and each new redirect/reconnection) whose
      # address is in a blocked range.
      start_proxy() {
        proxy_port="$1"
        cat >"$runtime/squid.conf" <<EOF
      http_port 127.0.0.1:$proxy_port
      pid_filename $runtime/squid.pid
      cache_dir null /tmp
      coredump_dir /tmp
      access_log none
      cache_log $runtime/cache.log
      visible_hostname pi-public-browser
      forwarded_for delete
      via off
      # Squid 7.6 parses the IPv4-mapped IPv6 spellings below as ::/0 (see
      # aclIpParseIpData warnings), which denies every destination. Squid's
      # DNS results for these IPv4 destinations are IPv4 addresses, so the
      # native IPv4 entries retain the exact blocked networks/hosts and keep
      # dst's post-resolution enforcement for hostnames and redirects.
      acl blocked_destination dst 10.0.66.0/24 10.0.77.0/24 10.0.111.1/32 10.0.99.1/32
      http_access deny blocked_destination
      http_access allow all
      EOF
        squid -N -f "$runtime/squid.conf" >"$runtime/squid.stdout" 2>&1 &
        proxy_pid="$!"
      }

      # A unique ephemeral listener permits concurrent MCP processes. Retry on
      # a collision and wait for Squid rather than racing browser startup.
      proxy_port=""
      attempts=0
      while [ "$attempts" -lt 16 ]; do
        attempts="$((attempts + 1))"
        candidate_port="$((49152 + RANDOM % 16384))"
        start_proxy "$candidate_port"
        readiness_attempts=0
        while [ "$readiness_attempts" -lt 50 ]; do
          readiness_attempts="$((readiness_attempts + 1))"
          if nc -z -w 1 127.0.0.1 "$candidate_port" >/dev/null 2>&1; then
            proxy_port="$candidate_port"
            break 2
          fi
          if ! kill -0 "$proxy_pid" 2>/dev/null; then
            wait "$proxy_pid" 2>/dev/null || true
            proxy_pid=""
            break
          fi
          sleep 0.1
        done
        if [ -n "$proxy_pid" ]; then
          kill -KILL "$proxy_pid" 2>/dev/null || true
          wait "$proxy_pid" 2>/dev/null || true
          proxy_pid=""
        fi
      done
      if [ -z "$proxy_port" ]; then
        >&2 printf '%s\n' "pi-public-browser-mcp: Squid did not become ready"
        exit 1
      fi

      bwrap \
        --unshare-all \
        --share-net \
        --die-with-parent \
        --new-session \
        --ro-bind /nix/store /nix/store \
        --proc /proc \
        --dev /dev \
        --tmpfs /tmp \
        --bind "$state" "$state" \
        --setenv HOME /tmp/home \
        --setenv PATH ${pkgs.lib.makeBinPath [ pkgs.coreutils ]} \
        ${playwrightMcp}/bin/playwright-mcp \
          --headless \
          --isolated \
          --executable-path=${pkgs.ungoogled-chromium}/bin/chromium \
          --proxy-server="http://127.0.0.1:$proxy_port" \
          --proxy-bypass="<-loopback>" \
          --block-service-workers \
          --no-webmcp \
          --viewport-size=1280,720 \
          --init-script=${browserInitScript} \
          --timeout-navigation=45000 \
          --timeout-action=10000 \
          --timeout-settle=1000 \
          --image-responses=omit \
          --output-dir="$state" \
          --output-max-size=104857600
    '';
  };
in
{
  home.packages = [ pi piCockpit publicBrowserMcp ];

  home.file = {
    ".config/pi-cockpit/APPEND_SYSTEM.md" = {
      force = true;
      source = ./pi-cockpit/APPEND_SYSTEM.md;
    };
    ".config/pi-cockpit/AGENTS.md" = {
      force = true;
      source = ./pi-cockpit/AGENTS.md;
    };
    ".config/pi-cockpit/nix-managed/work-proxmox-permission-gate.ts" = {
      source = ./pi-cockpit/work-proxmox-permission-gate.ts;
    };
    ".config/pi-cockpit/nix-managed/openrig-delegate.ts" = {
      text = builtins.replaceStrings [ "@SSH@" ] [ "${pkgs.openssh}/bin/ssh" ]
        (builtins.readFile ./pi-cockpit/openrig-delegate.ts);
    };
    ".config/pi-cockpit/nix-managed/plan-mode.ts" = {
      source = ./pi-cockpit/plan-mode.ts;
    };
    ".config/pi-cockpit/nix-managed/openrig-monitor" = {
      force = true;
      source = openrigMonitor;
    };
    ".config/pi-cockpit/themes/dracula.json" = {
      source = ./pi-cockpit/dracula.json;
    };
    ".config/pi-cockpit/nix-managed/engineering-memory/index.ts" = {
      # Keep the extension's git executable independent of user PATH/config.
      text = builtins.replaceStrings [ "@GIT@" "@SSH@" ] [ "${pkgs.git}/bin/git" "${pkgs.openssh}/bin/ssh" ]
        (builtins.readFile ./pi-cockpit/engineering-memory/index.ts);
    };
    ".config/pi-cockpit/mcp.json" = {
      force = true;
      text = builtins.toJSON {
        mcpServers = {
          playwright = {
            command = "${publicBrowserMcp}/bin/pi-public-browser-mcp";
            exposure = "deferred";
            description = "Public-web research in an isolated, unauthenticated headless browser.";
          };
          work-kubernetes = {
            command = "${mcpPackages.kubernetes-mcp-server}/bin/kubernetes-mcp-server";
            args = [ "--read-only" "--toolsets" "core" "--kubeconfig" config.sops.secrets.kubeconfig.path ];
            exposure = "deferred";
            description = "Read-only Kubernetes access for the work environment.";
          };
          work-proxmox = {
            command = "${mcpPackages.mcp-proxmox}/bin/mcp-proxmox";
            env = {
              PROXMOX_HOST = "proxmox0002.pacific.luhono.com";
              PROXMOX_PORT = "8006";
              PROXMOX_USER = "root@pam";
              PROXMOX_TOKEN_NAME = "tofu";
              PROXMOX_TOKEN_VALUE = "!${pkgs.coreutils}/bin/cat ${config.sops.secrets.proxmox-token.path}";
              PROXMOX_ALLOW_ELEVATED = "true";
              PROXMOX_VERIFY_TLS = "false";
            };
            exposure = "deferred";
            description = "Work Proxmox access; Pi confirms each non-read-only tool call.";
          };
        };
      };
    };
  };

  # Pi persists provider authentication and model choices in settings.json. Add
  # the Nix-managed extension without replacing those user-owned selections.
  home.activation.configurePiCockpitPermissionGate = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    settings="$HOME/.config/pi-cockpit/settings.json"
    settings_lock="$settings.lock"
    extensions='["nix-managed/work-proxmox-permission-gate.ts", "nix-managed/openrig-delegate.ts", "nix-managed/plan-mode.ts", "nix-managed/engineering-memory/index.ts", "nix-managed/openrig-monitor/index.ts"]'
    # These sources are deliberately version-pinned in the Nix expression. Pi
    # reconciles package sources declared in settings without touching provider
    # credentials or model selections.
    packages='["npm:pi-ask-questions@0.4.0", "npm:pi-subagents@0.82.1", "npm:@juicesharp/rpiv-todo@2.15.0"]'
    ${pkgs.coreutils}/bin/mkdir -p -m 700 "$HOME/.config/pi-cockpit"
    # Pi-compatible proper-lockfile convention: mkdir of <target>.lock is the
    # atomic lock acquisition.  Never remove a lock we did not create and fail
    # rather than racing a running Pi process and replacing its settings.
    if ! ${pkgs.coreutils}/bin/mkdir -m 700 "$settings_lock"; then
      >&2 ${pkgs.coreutils}/bin/printf '%s\n' "refusing to modify Pi settings while $settings_lock exists"
      exit 1
    fi
    cleanup_settings_lock() { ${pkgs.coreutils}/bin/rmdir "$settings_lock" 2>/dev/null || true; }
    trap cleanup_settings_lock EXIT HUP INT TERM
    if [ ! -e "$settings" ]; then
      ${pkgs.coreutils}/bin/printf '%s\n' '{}' > "$settings"
    fi
    temporary="$(${pkgs.coreutils}/bin/mktemp "$settings.XXXXXX")"
    ${pkgs.jq}/bin/jq --argjson extensions "$extensions" --argjson packages "$packages" '
      if type != "object" then error("Pi cockpit settings must be a JSON object")
      elif (.extensions? != null and (.extensions | type) != "array") then
        error("Pi cockpit settings.extensions must be an array")
      elif (.packages? != null and (.packages | type) != "array") then
        error("Pi cockpit settings.packages must be an array")
      else
        .theme = "dracula" |
        .extensions = reduce $extensions[] as $extension (.extensions // [];
          if index($extension) == null then . + [$extension] else . end) |
        .packages = reduce $packages[] as $package (.packages // [];
          if index($package) == null then . + [$package] else . end)
      end
    ' "$settings" > "$temporary"
    ${pkgs.coreutils}/bin/chmod 600 "$temporary"
    ${pkgs.coreutils}/bin/mv "$temporary" "$settings"
    trap - EXIT HUP INT TERM
    cleanup_settings_lock
  '';

  systemd.user.tmpfiles.rules = [
    "d %h/.local/state/pi-cockpit 0700 - - -"
    "d %h/.local/state/pi-cockpit/browser 0700 - - -"
    "d %h/.local/state/pi-cockpit/memory 0700 - - -"
    "d %h/.local/state/pi-cockpit/delegations 0700 - - -"
    "d %h/.local/state/pi-cockpit/openrig-monitor 0700 - - -"
    "d %h/.local/state/pi-cockpit/signal 0700 - - -"
  ];
}
