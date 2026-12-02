{ inputs, primaryUser, ... }:

{
  imports = [
    inputs.ags.homeManagerModules.default
    inputs.walker.homeManagerModules.default
    inputs.sops-nix.homeManagerModules.sops
    inputs.rex.homeManagerModules.default
    ./packages.nix
    ./pi-cockpit.nix
    ./no-mistakes.nix
    ./opencode.nix
    ./shell.nix
    ./ssh.nix
    ./neovim.nix
    ./ghostty.nix
    ./hyprland.nix
    ./machines/framework/monitors.nix
    ./mako.nix
    ./screensaver.nix
    ./desktop.nix
  ];

  home.username = primaryUser;
  home.homeDirectory = "/home/${primaryUser}";
  home.stateVersion = "26.05";

  programs.home-manager.enable = true;
  programs.rex.enable = true;
}
