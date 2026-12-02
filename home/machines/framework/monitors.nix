{ pkgs, lib, ... }:

let
  frameworkMonitorProfile = pkgs.writeShellApplication {
    name = "framework-monitor-profile";
    runtimeInputs = [
      pkgs.coreutils
      pkgs.hyprland
      pkgs.jq
    ];
    text = ''
      set -eu

      laptop_output="eDP-1"
      runtime_dir="''${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
      lock_dir="$runtime_dir/framework-monitor-profile.lock"

      log() {
        printf '%s\n' "$*"
      }

      monitors_json() {
        hyprctl monitors all -j
      }

      connected_external_output() {
        for status_file in /sys/class/drm/card*-*/status; do
          [ -e "$status_file" ] || continue
          [ "$(tr -d '\n' < "$status_file")" = connected ] || continue

          connector="$(basename "$(dirname "$status_file")")"
          output="''${connector#*-}"
          [ "$output" != "$laptop_output" ] || continue
          case "$output" in Writeback-*) continue ;; esac
          monitors_json | jq -e --arg output "$output" '.[] | select(.name == $output)' >/dev/null || continue

          printf '%s\n' "$output"
          return
        done
      }

      output_active() {
        monitors_json | jq -e --arg output "$1" '
          .[] | select(.name == $output) | select(.disabled == false)
        ' >/dev/null
      }

      other_output_active() {
        monitors_json | jq -e --arg laptop "$laptop_output" '
          .[] | select(.name != $laptop) | select(.disabled == false)
        ' >/dev/null
      }

      best_mode() {
        monitors_json | jq -r --arg output "$1" '
          .[] | select(.name == $output) | .availableModes
          | map(capture("^(?<width>[0-9]+)x(?<height>[0-9]+)@(?<refresh>[0-9.]+)Hz$")
              | .width |= tonumber | .height |= tonumber | .refresh |= tonumber)
          | (map(select(.width * 9 == .height * 16)) | if length > 0 then . else null end) as $widescreen
          | ($widescreen // .)
          | sort_by(.width * .height, .refresh)
          | last
          | "\(.width)x\(.height)@\(.refresh)"
        '
      }

      dual_profile_active() {
        output="$1"
        mode="$(best_mode "$output")"
        resolution="''${mode%@*}"
        refresh="''${mode#*@}"

        monitors_json | jq -e \
          --arg output "$output" \
          --arg laptop "$laptop_output" \
          --arg resolution "$resolution" \
          --argjson refresh "$refresh" '
          any(.[]; .name == $laptop and .disabled == false and .x == 0 and .y == 0 and .scale == 1.5)
          and any(.[];
            .name == $output
            and .disabled == false
            and .x == 1920
            and .y == 0
            and .scale == 1
            and ("\(.width)x\(.height)" == $resolution)
            and ((.refreshRate - $refresh) | fabs < 0.01)
          )
        ' >/dev/null
      }

      laptop_profile_active() {
        monitors_json | jq -e --arg laptop "$laptop_output" '
          any(.[]; .name == $laptop and .disabled == false and .x == 0 and .y == 0 and .scale == 1.5)
        ' >/dev/null \
          && ! other_output_active
      }

      hypr_eval() {
        hyprctl eval "$1" >/dev/null
      }

      focus_output_workspace() {
        if output_active "$1"; then
          hypr_eval "hl.dispatch(hl.dsp.focus({ monitor = \"$1\" }))"
          hypr_eval "hl.dispatch(hl.dsp.focus({ workspace = $2, on_current_monitor = true }))"
        fi
      }

      move_media_windows_to_workspace_one() {
        hyprctl clients -j | jq -r '.[] | select(.workspace.name == "6") | .address' |
          while IFS= read -r address; do
            [ -n "$address" ] || continue
            hyprctl dispatch movetoworkspacesilent "1,address:$address" >/dev/null
          done
      }

      disable_other_outputs() {
        monitors_json | jq -r --arg laptop "$laptop_output" '
          .[] | select(.name != $laptop) | select(.disabled == false) | .name
        ' | while IFS= read -r output; do
          [ -n "$output" ] || continue
          hypr_eval "hl.monitor({ output = \"$output\", disabled = true })"
        done
      }

      apply_external() {
        local output="$1" mode external_workspace laptop_workspace workspace

        if ! dual_profile_active "$output"; then
          mode="$(best_mode "$output")"
          log "applying dual-monitor profile on $output at $mode"
          hypr_eval "hl.monitor({ output = \"$output\", mode = \"$mode\", position = \"1920x0\", scale = 1 })"
          hypr_eval "hl.monitor({ output = \"$laptop_output\", mode = \"preferred\", position = \"0x0\", scale = 1.5 })"
          sleep 1
        fi

        if ! output_active "$output" || ! output_active "$laptop_output"; then
          log "dual-monitor profile did not become active"
          return
        fi

        # Monitor geometry can already be correct before workspace placement is.
        laptop_workspace="$(monitors_json | jq -r --arg laptop "$laptop_output" '.[] | select(.name == $laptop) | .activeWorkspace.id')"
        external_workspace="$(monitors_json | jq -r --arg output "$output" '.[] | select(.name == $output) | .activeWorkspace.id')"
        if [ "$laptop_workspace" != 6 ]; then
          if hyprctl workspaces -j | jq -e --arg laptop "$laptop_output" 'any(.[]; .id == 6 and .monitor != $laptop)' >/dev/null; then
            hyprctl dispatch moveworkspacetomonitor "6 $laptop_output" >/dev/null
          fi
          focus_output_workspace "$laptop_output" 6
        fi

        # Move whole workspaces so any windows on them move together.
        hyprctl workspaces -j |
          jq -r --arg laptop "$laptop_output" '.[] | select(.monitor == $laptop and .id > 0 and .id != 6) | .id' |
          while IFS= read -r workspace; do
            hyprctl dispatch moveworkspacetomonitor "$workspace $output" >/dev/null
          done

        case "$external_workspace" in
          0 | 6) external_workspace=1 ;;
        esac

        if [ "$laptop_workspace" != 6 ]; then
          focus_output_workspace "$output" "$external_workspace"
        fi
      }

      apply_laptop() {
        if laptop_profile_active && [ -z "$(connected_external_output)" ]; then
          return
        fi

        log "applying internal profile"
        hypr_eval "hl.monitor({ output = \"$laptop_output\", mode = \"preferred\", position = \"0x0\", scale = 1.5 })"
        sleep 0.5

        if output_active "$laptop_output"; then
          focus_output_workspace "$laptop_output" 1
          move_media_windows_to_workspace_one
          disable_other_outputs
        fi
      }

      reconcile_once() {
        if ! mkdir "$lock_dir" 2>/dev/null; then
          return
        fi

        cleanup() {
          rmdir "$lock_dir" 2>/dev/null || true
        }

        trap cleanup EXIT
        trap 'cleanup; exit 0' INT TERM

        output="$(connected_external_output)"
        sleep 1

        if [ "$output" != "$(connected_external_output)" ]; then
          log "connector state changed during debounce"
        elif [ -n "$output" ]; then
          apply_external "$output"
        else
          apply_laptop
        fi

        rmdir "$lock_dir" 2>/dev/null || true
        trap - EXIT INT TERM
      }

      while true; do
        reconcile_once || true
        sleep 2
      done
    '';
  };
in
{
  systemd.user.services.framework-monitor-profile = {
    Unit = {
      Description = "Framework monitor profile reconciler";
      After = [ "graphical-session.target" ];
      PartOf = [ "graphical-session.target" ];
    };

    Service = {
      ExecStart = "${frameworkMonitorProfile}/bin/framework-monitor-profile";
      Restart = "always";
      RestartSec = 1;
    };

    Install.WantedBy = [ "graphical-session.target" ];
  };

  home.activation.removeLegacyMonitorProfiles = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    $DRY_RUN_CMD systemctl --user disable --now l14-monitor-profile.service monitor-profile.service >/dev/null 2>&1 || true
    $DRY_RUN_CMD rm -f \
      "$HOME/.config/systemd/user/monitor-profile.service" \
      "$HOME/.config/systemd/user/graphical-session.target.wants/monitor-profile.service"
    $DRY_RUN_CMD systemctl --user daemon-reload >/dev/null 2>&1 || true
  '';
}
