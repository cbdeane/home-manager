{ ... }:

{
  home.sessionVariables.NO_MISTAKES_TELEMETRY = "0";

  home.activation.secureNoMistakesHome =
    let
      mkdir = "/run/current-system/sw/bin/mkdir";
      chmod = "/run/current-system/sw/bin/chmod";
    in
    ''
      ${mkdir} -p "$HOME/.no-mistakes"
      ${chmod} 700 "$HOME/.no-mistakes"
    '';

  xdg.configFile."../.no-mistakes/config.yaml" = {
    text = ''
      agent: pi
      agent_path_override:
        pi: pi
      agent_config:
        pi:
          model: openai/gpt-6.1-sol
          effort: high
      session_reuse: true
      intent:
        enabled: false
      ci:
        revalidate_repairs: true
      auto_fix:
        rebase: 3
        review: 3
        test: 3
        document: 3
        lint: 3
        ci: 3
    '';
  };
}
