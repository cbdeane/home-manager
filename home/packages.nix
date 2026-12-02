{pkgs, ...}:
let
  openrig = pkgs.callPackage ../pkgs/openrig.nix { };
  no-mistakes = pkgs.callPackage ../pkgs/no-mistakes.nix { };
  gccCommands = pkgs.runCommand "gcc-commands-${pkgs.gcc.version}" { } ''
    mkdir -p "$out/bin"
    ln -s "${pkgs.gcc}/bin/gcc" "${pkgs.gcc}/bin/g++" "$out/bin/"
  '';
in
{
  programs.firefox = {
    enable = true;
    policies.DNSOverHTTPS.ExcludedDomains = [
      "luhono.com"
      "luhonoco.com"
      "guardwellfarm.com"
      "middlebrow.com"
      "luhono.co"
      "luhonostaging.com"
    ];
  };

  home.packages = with pkgs; [
    # Network utilities
    bind.dnsutils
    nmap
    overskride
    traceroute
    whois

    # Office
    libreoffice
    drawio
    pandoc
    typst

    # Multimedia
    gimp
    rhythmbox

    # Terminal utilities
    ripgrep
    htop
    bat
    jq
    eza
    dust
    duf
    nvd
    pwgen
    tree
    fastfetch

    # Image editing
    imagemagick

    # Image viewers
    loupe

    # File managers
    file-roller
    udiskie

    # Developer utils
    distrobox
    postman
    protobuf

    # Kubernetes and CI/CD
    kubectl
    talosctl
    k9s
    opentofu
    fluxcd
    glab
    kubeconform
    gitleaks

    # Secrets management and future enrollment tooling
    sops
    age
    age-plugin-yubikey
    ssh-to-age
    yubikey-manager

    # Desktop
    pavucontrol
    brightnessctl
    playerctl
    awww
    breeze-hacked-cursor-theme
    kdePackages.breeze

    # Chat
    vesktop
    element-desktop
    signal-desktop
    weechat
    whatsapp-electron
    obs-studio

    # Screenshot stack
    wayfreeze
    slurp
    grim
    wl-clipboard

    # Editors
    vim

    # Browsers
    ungoogled-chromium

    # Terminal
    ghostty

    # Languages
    go
    rustup
    nodejs
    openrig
    no-mistakes
    python3
    uv
    clang
    # Keep Clang as the default for shared names such as cc and c++.
    gccCommands
    zig

    # Build tooling
    gnumake
    cmake
    pkg-config

    # Shell build tooling
    shfmt
  ];
}
