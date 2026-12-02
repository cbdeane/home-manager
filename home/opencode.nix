{ config, inputs, lib, pkgs, ... }:
let
  mcpPackages = pkgs.callPackage ../pkgs/mcp.nix { };
  bunInstallDir = "${config.home.homeDirectory}/.cache/.bun";
  codexPluginVersion = "0.1.0";
  codexPluginArchiveSha256 = "5b8edc500d796df448cdbac9686155acd8864abeb713085bff7775573baccbf1";
  codexPluginTreeHash = "sha256-697KyxMBha8vOR/Kkx6jVFa0lofhswhZnmanhVD0IyI=";
  codexPluginPath = "${config.home.homeDirectory}/.local/share/opencode/plugins/luhono.gpt-usage-and-reset/${codexPluginVersion}";
  memoryGitlab = pkgs.writeShellApplication {
    name = "opencode-memory-gitlab";
    runtimeInputs = [ pkgs.glab pkgs.jq ];
    text = ''
      operation="''${1:-}"
      if [ -z "$operation" ]; then
        echo "usage: opencode-memory-gitlab <file-create|file-update|issue-create|issue-note> ..." >&2
        exit 2
      fi
      shift

      validate_project() {
        if [[ ! "$1" =~ ^luhono/[A-Za-z0-9][A-Za-z0-9_.-]*(/[A-Za-z0-9][A-Za-z0-9_.-]*)*$ || "$1" == *"/.."* ]]; then
          echo "issue project must be a canonical path in the luhono namespace" >&2
          exit 2
        fi
      }

      case "$operation" in
        file-create)
          if [ "$#" -ne 3 ]; then
            echo "usage: opencode-memory-gitlab file-create <path> <message> <content>" >&2
            exit 2
          fi
          path="$1"
          if [[ -z "$path" || "$path" == /* || "$path" == ".." || "$path" == ../* || "$path" == */../* || "$path" == */.. || "$path" == *$'\n'* || "$path" == *$'\r'* ]]; then
            echo "memory path must be a safe relative path" >&2
            exit 2
          fi
          encoded_path="$(jq -nr --arg path "$path" '$path | @uri')"
          glab api --hostname gitlab.com --method POST "projects/luhono%2Fengineering-memory/repository/files/$encoded_path" \
            --raw-field "branch=main" \
            --raw-field "commit_message=$2" \
            --raw-field "content=$3"
          ;;
        file-update)
          if [ "$#" -ne 4 ]; then
            echo "usage: opencode-memory-gitlab file-update <path> <last-commit-id> <message> <content>" >&2
            exit 2
          fi
          path="$1"
          if [[ -z "$path" || "$path" == /* || "$path" == ".." || "$path" == ../* || "$path" == */../* || "$path" == */.. || "$path" == *$'\n'* || "$path" == *$'\r'* ]]; then
            echo "memory path must be a safe relative path" >&2
            exit 2
          fi
          encoded_path="$(jq -nr --arg path "$path" '$path | @uri')"
          glab api --hostname gitlab.com --method PUT "projects/luhono%2Fengineering-memory/repository/files/$encoded_path" \
            --raw-field "branch=main" \
            --raw-field "last_commit_id=$2" \
            --raw-field "commit_message=$3" \
            --raw-field "content=$4"
          ;;
        issue-create)
          if [ "$#" -ne 3 ]; then
            echo "usage: opencode-memory-gitlab issue-create <project> <title> <description>" >&2
            exit 2
          fi
          validate_project "$1"
          glab issue create --repo "https://gitlab.com/$1" --title "$2" --description "$3" --yes
          ;;
        issue-note)
          if [ "$#" -ne 3 ]; then
            echo "usage: opencode-memory-gitlab issue-note <project> <issue-id> <message>" >&2
            exit 2
          fi
          validate_project "$1"
          if [[ ! "$2" =~ ^[0-9]+$ ]]; then
            echo "issue ID must be numeric" >&2
            exit 2
          fi
          glab issue note "$2" --repo "https://gitlab.com/$1" --message "$3"
          ;;
        *)
          echo "unknown operation: $operation" >&2
          exit 2
          ;;
      esac
    '';
  };
  gitPushScript = ''
    if [ "$#" -ne 0 ]; then
      echo "usage: opencode-git-push" >&2
      exit 2
    fi

    branch="$(git symbolic-ref --quiet --short HEAD)" || {
      echo "refusing to push from a detached HEAD" >&2
      exit 1
    }
    git check-ref-format --branch "$branch" >/dev/null || {
      echo "current branch name is invalid" >&2
      exit 1
    }
    case "$branch" in
      main | master | production | prod | release | release/*)
        echo "refusing to push protected branch: $branch" >&2
        exit 1
        ;;
    esac

    mapfile -t push_urls < <(git remote get-url --all --push origin) || {
      echo "origin remote is required" >&2
      exit 1
    }
    if [ "''${#push_urls[@]}" -ne 1 ]; then
      echo "origin must have exactly one push URL" >&2
      exit 1
    fi
    origin="''${push_urls[0]}"
    case "$origin" in
      git@gitlab.com:*) project="''${origin#git@gitlab.com:}" ;;
      https://gitlab.com/*) project="''${origin#https://gitlab.com/}" ;;
      ssh://git@gitlab.com/*) project="''${origin#ssh://git@gitlab.com/}" ;;
      *)
        echo "origin push URL must be a GitLab.com luhono or private-agent project" >&2
        exit 1
        ;;
    esac
    project="''${project%.git}"
    if [[ ! "$project" =~ ^(luhono|private-agent)/[A-Za-z0-9][A-Za-z0-9_.-]*(/[A-Za-z0-9][A-Za-z0-9_.-]*)*$ || "$project" == *"/.."* ]]; then
      echo "origin push URL does not name a canonical luhono or private-agent project" >&2
      exit 1
    fi

    project_id="$(jq -nr --arg project "$project" '$project | @uri')"
    protected_patterns="$(glab api --hostname gitlab.com --paginate "projects/$project_id/protected_branches?per_page=100" | jq -sr '.[][] | .name')"
    while IFS= read -r pattern; do
      # shellcheck disable=SC2053 # GitLab protected-branch names may be globs.
      if [ -n "$pattern" ] && [[ "$branch" == $pattern ]]; then
        echo "refusing to push GitLab-protected branch: $branch" >&2
        exit 1
      fi
    done <<<"$protected_patterns"

    exec git push origin "HEAD:$branch"
  '';
  gitPush = pkgs.writeShellApplication {
    name = "opencode-git-push";
    runtimeInputs = [ pkgs.git pkgs.glab pkgs.jq ];
    text = gitPushScript;
  };
  gitlabMergeScript = ''
      if [ "$#" -ne 4 ]; then
        echo "usage: opencode-gitlab-merge <luhono/project> <mr-iid> <expected-head-sha> <expected-target-branch>" >&2
        exit 2
      fi

      project="$1"
      iid="$2"
      expected_sha="$3"
      expected_target="$4"
      if [[ ! "$project" =~ ^luhono/[A-Za-z0-9][A-Za-z0-9_.-]*(/[A-Za-z0-9][A-Za-z0-9_.-]*)*$ || "$project" == *"/.."* ]]; then
        echo "project must be a canonical GitLab.com path in the luhono namespace" >&2
        exit 2
      fi
      if [[ ! "$iid" =~ ^[0-9]+$ || ! "$expected_sha" =~ ^[0-9a-f]{40}$ ]]; then
        echo "MR IID must be numeric and expected head SHA must be a lowercase full SHA" >&2
        exit 2
      fi
      if [[ ! "$expected_target" =~ ^[A-Za-z0-9][A-Za-z0-9._/-]*$ || "$expected_target" == *".."* || "$expected_target" == *"//"* || "$expected_target" == */ || "$expected_target" == *. ]]; then
        echo "expected target branch is invalid" >&2
        exit 2
      fi

      protected_branch() {
        case "$1" in
          main | master | production | prod | release | release/*) return 0 ;;
          *) return 1 ;;
        esac
      }

      project_id="$(jq -nr --arg project "$project" '$project | @uri')"
      mr="$(glab api --hostname gitlab.com "projects/$project_id/merge_requests/$iid")"
      actual_sha="$(jq -er '.sha' <<<"$mr")"
      actual_target="$(jq -er '.target_branch' <<<"$mr")"
      source_branch="$(jq -er '.source_branch' <<<"$mr")"
      source_project_id="$(jq -er '.source_project_id' <<<"$mr")"
      target_project_id="$(jq -er '.target_project_id' <<<"$mr")"

      if [ "$actual_sha" != "$expected_sha" ] || [ "$actual_target" != "$expected_target" ]; then
        echo "MR head SHA or target branch changed since approval" >&2
        exit 1
      fi
      if [ "$(jq -er '.state' <<<"$mr")" != "opened" ] || [ "$(jq -r '.draft // .work_in_progress // false' <<<"$mr")" = "true" ]; then
        echo "MR is not an open, ready-for-review merge request" >&2
        exit 1
      fi
      if [ "$source_project_id" != "$target_project_id" ] || protected_branch "$source_branch"; then
        echo "refusing forked or protected-source merge request" >&2
        exit 1
      fi
      if [ "$(jq -r '.head_pipeline.status // empty' <<<"$mr")" != "success" ]; then
        echo "MR head pipeline is not successful" >&2
        exit 1
      fi
      if [ "$(jq -r '.detailed_merge_status // .merge_status // empty' <<<"$mr")" != "mergeable" ]; then
        echo "MR has an unresolved merge blocking state" >&2
        exit 1
      fi
      if [ "$(jq -r '.blocking_discussions_resolved // true' <<<"$mr")" != "true" ]; then
        echo "MR has unresolved blocking discussions" >&2
        exit 1
      fi
      unresolved_discussions="$(glab api --hostname gitlab.com --paginate "projects/$project_id/merge_requests/$iid/discussions?per_page=100" | jq -s '[.[][] | .notes[]? | select((.resolvable // false) and ((.resolved // false) | not))] | length')"
      if [ "$unresolved_discussions" -ne 0 ]; then
        echo "MR has unresolved resolvable discussions" >&2
        exit 1
      fi
      approval_state="$(glab api --hostname gitlab.com "projects/$project_id/merge_requests/$iid/approval_state")"
      if ! jq -e '(.rules | type == "array") and all(.rules[]; .approved == true)' <<<"$approval_state" >/dev/null; then
        echo "MR still requires GitLab approvals" >&2
        exit 1
      fi
      if [ "$(jq -r '.merge_when_pipeline_succeeds // false' <<<"$mr")" = "true" ] || [ "$(jq -r '.auto_merge_enabled // false' <<<"$mr")" = "true" ] || [ "$(jq -r '.merge_after // empty' <<<"$mr")" != "" ]; then
        echo "refusing auto-merge or delayed merge request" >&2
        exit 1
      fi

      exec glab api --hostname gitlab.com --method PUT "projects/$project_id/merge_requests/$iid/merge" --raw-field "sha=$expected_sha" --raw-field "merge_when_pipeline_succeeds=false"
  '';
  gitlabMerge = pkgs.writeShellApplication {
    name = "opencode-gitlab-merge";
    runtimeInputs = [ pkgs.glab pkgs.jq ];
    text = gitlabMergeScript;
  };
in {
  home.packages = [
    pkgs.bun
    mcpPackages.kubernetes-mcp-server
    mcpPackages.mcp-proxmox
    memoryGitlab
    gitPush
    gitlabMerge
  ];

  home.sessionPath = [ "${bunInstallDir}/bin" ];

  home.sessionVariables = {
    BUN_INSTALL = bunInstallDir;
    KUBECONFIG = config.sops.secrets.kubeconfig.path;
    TALOSCONFIG = config.sops.secrets.talosconfig.path;
  };

  # Extend the PATH set by NixOS's 50-systemd-path.conf.
  xdg.configFile."environment.d/60-opencode.conf".text = ''
    BUN_INSTALL=${bunInstallDir}
    PATH=${bunInstallDir}/bin''${PATH:+:}$PATH
  '';

  home.activation.installCodexUsagePlugin = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    target=${lib.escapeShellArg codexPluginPath}
    archive_sha256=${lib.escapeShellArg codexPluginArchiveSha256}
    tree_hash=${lib.escapeShellArg codexPluginTreeHash}
    parent="$(${pkgs.coreutils}/bin/dirname "$target")"
    ${pkgs.coreutils}/bin/mkdir -p "$parent"
    exec 9>"$parent/.install.lock"
    ${pkgs.util-linux}/bin/flock 9

    if [ -e "$target" ]; then
      actual_tree="$(${pkgs.nix}/bin/nix --extra-experimental-features nix-command hash path "$target")"
      if [ ! -f "$target/dist/tui.js" ] || [ "$actual_tree" != "$tree_hash" ]; then
        echo "refusing to use an unverified Codex plugin directory: $target" >&2
        exit 1
      fi
    elif ! ${pkgs.glab}/bin/glab auth status --hostname gitlab.com >/dev/null 2>&1; then
      echo "skipping Codex usage plugin install: glab is not authenticated for gitlab.com" >&2
    else
      tmp="$(${pkgs.coreutils}/bin/mktemp -d "$parent/.install-${codexPluginVersion}.XXXXXX")"
      trap '${pkgs.coreutils}/bin/rm -rf "$tmp"' EXIT

      ${pkgs.glab}/bin/glab release download "v${codexPluginVersion}" \
        --repo "luhono/gpt-usage-and-reset" \
        --asset-name "package.tgz*" \
        --dir "$tmp"
      (cd "$tmp" && ${pkgs.coreutils}/bin/sha256sum -c package.tgz.sha256)
      actual="$(${pkgs.coreutils}/bin/sha256sum "$tmp/package.tgz" | ${pkgs.coreutils}/bin/cut -d' ' -f1)"
      if [ "$actual" != "$archive_sha256" ]; then
        echo "Codex plugin checksum does not match the pinned release" >&2
        exit 1
      fi

      ${pkgs.coreutils}/bin/mkdir "$tmp/unpack"
      ${pkgs.gnutar}/bin/tar --use-compress-program=${pkgs.gzip}/bin/gzip -xf "$tmp/package.tgz" -C "$tmp/unpack"
      test -f "$tmp/unpack/package/dist/tui.js"
      actual_tree="$(${pkgs.nix}/bin/nix --extra-experimental-features nix-command hash path "$tmp/unpack/package")"
      if [ "$actual_tree" != "$tree_hash" ]; then
        echo "Codex plugin tree does not match the pinned release" >&2
        exit 1
      fi
      ${pkgs.coreutils}/bin/mv -T "$tmp/unpack/package" "$target"
      trap - EXIT
      ${pkgs.coreutils}/bin/rm -rf "$tmp"
    fi
  '';

  # Leave the global package unpinned so `opencode upgrade` can manage updates.
  home.activation.installOpenCode = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    export BUN_INSTALL=${lib.escapeShellArg bunInstallDir}
    if ! "$BUN_INSTALL/bin/opencode" --version >/dev/null 2>&1; then
      run ${pkgs.bun}/bin/bun install -g --trust @opencode/cli
      run "$BUN_INSTALL/bin/opencode" --version
    fi
  '';

  sops = {
    age.keyFile = "${config.home.homeDirectory}/.config/sops/age/keys.txt";
    secrets = {
      kubeconfig = {
        sopsFile = ../encrypted/kubeconfig.enc;
        format = "binary";
        mode = "0600";
      };
      proxmox-token = {
        sopsFile = ../encrypted/proxmox-token.enc;
        format = "binary";
        mode = "0600";
      };
      talosconfig = {
        sopsFile = ../encrypted/talosconfig.enc;
        format = "binary";
        mode = "0600";
      };
    };
  };

  home.file = {
    ".config/opencode/opencode.jsonc" = {
      force = true;
      text = builtins.toJSON {
        "$schema" = "https://opencode.ai/config.json";
        update = "notify";
        default_agent = "build";
        model = "openai/gpt-6.2-sol";
        policies = [
          {
            action = "provider.use";
            resource = "*";
            effect = "deny";
          }
          {
            action = "provider.use";
            resource = "openai";
            effect = "allow";
          }
        ];
        permissions = [
          {
            action = "shell";
            resource = "*";
            effect = "allow";
          }
          {
            action = "shell";
            resource = "*git push*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* push*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git reset*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* reset*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git rebase*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* rebase*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git commit*--amend*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* commit*--amend*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git commit*--no-verify*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* commit*--no-verify*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git commit -n*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git merge*--no-verify*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git *--no-verify*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*core.hooksPath*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git branch -[dD]*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git branch --delete*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git branch --force*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git tag -d*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git tag --delete*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git remote remove*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git remote set-url*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* remote add*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* remote rename*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* remote set-branches*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* remote set-head*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* config*remote.*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git* config*url.*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git update-ref*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git filter-*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git reflog expire*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git gc *--prune*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git clean*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git stash clear*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*git stash drop*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "bash -c *";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "sh -c *";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "zsh -c *";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "eval *";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*glab* mr merge*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "*glab* api*";
            effect = "deny";
          }
          {
            action = "proxmox_*";
            resource = "*";
            effect = "deny";
          }
          {
            action = "shell";
            resource = "opencode-git-push";
            effect = "allow";
          }
          {
            action = "shell";
            resource = "*opencode-gitlab-merge*";
            effect = "ask";
          }
          {
            action = "shell";
            resource = "opencode-gitlab-merge *";
            effect = "ask";
          }
        ];
        agents = {
          plan.model = "openai/gpt-6.2-sol";
          general.model = "openai/gpt-6.1-terra";
          explore.model = "openai/gpt-6.2-astra-fast";
          compaction.model = "openai/gpt-6.2-sol";
          summary.model = "openai/gpt-6.2-astra-fast";
          build = {
            model = "openai/gpt-6.2-sol";
            permissions = [
              {
                action = "subagent";
                resource = "*";
                effect = "deny";
              }
              {
                action = "subagent";
                resource = "engineer";
                effect = "allow";
              }
              {
                action = "subagent";
                resource = "investigate";
                effect = "allow";
              }
              {
                action = "subagent";
                resource = "memory";
                effect = "allow";
              }
              {
                action = "subagent";
                resource = "review";
                effect = "allow";
              }
              {
                action = "subagent";
                resource = "scout";
                effect = "allow";
              }
              {
                action = "proxmox_*";
                resource = "*";
                effect = "ask";
              }
            ];
          };
          engineer = {
            model = "openai/gpt-6.2-sol";
            permissions = [
              {
                action = "proxmox_*";
                resource = "*";
                effect = "ask";
              }
            ];
          };
          investigate.model = "openai/gpt-6.1-terra";
          review.model = "openai/gpt-6.1-terra";
          title = {
            model = "openai/gpt-6.2-astra-fast";
          };
        };
        mcp = {
          servers = {
            kubernetes = {
              type = "local";
              command = [ "${mcpPackages.kubernetes-mcp-server}/bin/kubernetes-mcp-server" "--read-only" "--kubeconfig" config.sops.secrets.kubeconfig.path ];
              enabled = true;
            };
            proxmox = {
              type = "local";
              command = [ "${mcpPackages.mcp-proxmox}/bin/mcp-proxmox" ];
              enabled = true;
              environment = {
                PROXMOX_HOST = "proxmox0002.pacific.luhono.com";
                PROXMOX_PORT = "8006";
                PROXMOX_USER = "root@pam";
                PROXMOX_TOKEN_NAME = "tofu";
                PROXMOX_TOKEN_VALUE = "{file:${config.sops.secrets.proxmox-token.path}}";
                PROXMOX_ALLOW_ELEVATED = "true";
                PROXMOX_VERIFY_TLS = "false";
              };
            };
          };
        };
      };
    };
    ".config/opencode/cli.json" = {
      force = true;
      text = builtins.toJSON {
        "$schema" = "https://opencode.ai/v2/cli.json";
        theme.name = "dracula";
        plugins = [
          "${codexPluginPath}/dist/tui.js"
          "@mohak34/opencode-notifier@latest"
          "-opencode.notifications"
        ];
        diffs.wrap = "word";
        session = {
          sidebar = "auto";
          scrollbar = false;
          thinking = "hide";
        };
        animations = true;
      };
    };
    ".config/opencode/opencode-notifier.json" = {
      force = true;
      text = builtins.toJSON {
        sound = false;
      };
    };
    ".config/opencode/AGENTS.md" = {
      force = true;
      source = ./opencode/AGENTS.md;
    };
    ".config/opencode/agents/engineer.md" = {
      force = true;
      source = ./opencode/agents/engineer.md;
    };
    ".config/opencode/agents/investigate.md" = {
      force = true;
      source = ./opencode/agents/investigate.md;
    };
    ".config/opencode/agents/memory.md" = {
      force = true;
      source = ./opencode/agents/memory.md;
    };
    ".config/opencode/agents/review.md" = {
      force = true;
      source = ./opencode/agents/review.md;
    };
    ".config/opencode/agents/scout.md" = {
      force = true;
      source = ./opencode/agents/scout.md;
    };
  };
}
