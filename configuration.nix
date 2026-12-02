# Edit this configuration file to define what should be installed on
# your system.  Help is available in the configuration.nix(5) man page
# and in the NixOS manual (accessible by running ‘nixos-help’).
{
  config,
  pkgs,
  primaryUser,
  ...
}:
let
  elegantSddm =
    pkgs.elegant-sddm.overrideAttrs
      (old: {
        postInstall = (old.postInstall or "") + ''
          cp ${./assets/sddm-finlandaurora.jpg} $out/share/sddm/themes/Elegant/sddm-finlandaurora.jpg
          substituteInPlace $out/share/sddm/themes/Elegant/theme.conf \
            --replace-fail 'background=background.jpg' 'background=sddm-finlandaurora.jpg'
          substituteInPlace $out/share/sddm/themes/Elegant/Main.qml \
            --replace-fail 'anchors.topMargin: parent.height / 5' \
              'anchors.topMargin: parent.height * 0.32'
          substituteInPlace $out/share/sddm/themes/Elegant/UserAvatar.qml \
            --replace-fail 'ctx.lineWidth = 6' 'ctx.lineWidth = 0'
          substituteInPlace $out/share/sddm/themes/Elegant/LoginFrame.qml \
            --replace-fail 'property string userName: userModel.lastUser' \
              'property string userName: "${primaryUser}"' \
            --replace-fail 'id: userIconRec' \
              $'id: userIconRec\n            enabled: false' \
            --replace-fail 'sddm.login(userNameText.text, passwdInput.text, sessionIndex)' \
              'sddm.login("${primaryUser}", passwdInput.text, sessionIndex)'
          substituteInPlace $out/share/sddm/themes/Elegant/Main.qml \
            --replace-fail 'visible: userFrame.isMultipleUsers()' 'visible: false'
          substituteInPlace $out/share/sddm/themes/Elegant/UserFrame.qml \
            --replace-fail 'if (name === userModel.lastUser)' 'if (name === "${primaryUser}")'
        '';
      });
  sddmUserIcon = pkgs.runCommand "sddm-user-icon" { } ''
    mkdir -p $out/share/sddm/faces
    cp ${./assets/sddm-fastfetch-avatar.png} $out/share/sddm/faces/${primaryUser}.face.icon
  '';
in
{
  imports = [
    # Include the results of the hardware scan.
    ./hardware-configuration.nix
  ];

  # Kernel Verison
  boot.kernelPackages = pkgs.linuxPackages_latest;

  # Bootloader.
  boot.loader.systemd-boot.enable = true;
  boot.loader.systemd-boot.configurationLimit = 10;
  boot.loader.efi.canTouchEfiVariables = true;

  networking.hostName = "nixos"; # Define your hostname.
  # networking.wireless.enable = true;  # Enables wireless support via wpa_supplicant.

  networking.hosts = {
    "10.0.10.13" = [
      "proxmox0001.pacific.luhono.com"
      "proxmox0001"
    ];
    "10.0.10.14" = [
      "proxmox0002.pacific.luhono.com"
      "proxmox0002"
    ];
    "10.0.10.15" = [
      "proxmox0003.pacific.luhono.com"
      "proxmox0003"
    ];
    "10.0.10.16" = [
      "proxmox0004.pacific.luhono.com"
      "proxmox0004"
    ];
    "10.0.50.21" = [ "arturo" ];
    "10.0.10.33" = [ "ntfy" ];
    "192.168.1.109" = [ "beelink" ];
  };

  # Enable networking
  networking.networkmanager.enable = true;

  services.logind.settings.Login = {
    HandleLidSwitch = "suspend";
    HandleLidSwitchExternalPower = "ignore";
  };

  services.resolved.enable = true;

  sops = {
    age.keyFile = "/home/${primaryUser}/.config/sops/age/keys.txt";
    useSystemdActivation = true;
    secrets.luhono-wireguard = {
      sopsFile = ./encrypted/luhono-wireguard.conf.enc;
      format = "binary";
      mode = "0400";
      restartUnits = [ "wg-quick-luhono.service" ];
    };
    secrets.rex-netrc = {
      sopsFile = ./encrypted/rex-netrc.enc;
      format = "binary";
      mode = "0400";
      restartUnits = [ "nix-daemon.service" ];
    };
  };

  networking.wg-quick.interfaces.luhono.configFile = config.sops.secrets.luhono-wireguard.path;

  systemd.services."wg-quick-luhono" = {
    requires = [
      "sops-install-secrets.service"
      "systemd-resolved.service"
    ];
    after = [
      "sops-install-secrets.service"
      "systemd-resolved.service"
    ];
  };

  systemd.services.home-network-routes = {
    description = "Route home VLANs outside the luhono WireGuard tunnel";
    wantedBy = [ "multi-user.target" ];
    after = [
      "NetworkManager-wait-online.service"
      "wg-quick-luhono.service"
    ];
    wants = [ "NetworkManager-wait-online.service" ];
    path = [ pkgs.iproute2 ];
    serviceConfig = {
      Type = "oneshot";
      RemainAfterExit = true;
    };
    script = ''
      if ip route get 10.0.111.1 | grep -q 'dev wlp192s0'; then
        for subnet in 10.0.99.0/24 10.0.77.0/24 10.0.66.0/24; do
          ip route replace "$subnet" via 10.0.111.1 dev wlp192s0
        done
      fi
    '';
    preStop = ''
      for subnet in 10.0.99.0/24 10.0.77.0/24 10.0.66.0/24; do
        ip route del "$subnet" via 10.0.111.1 dev wlp192s0 2>/dev/null || true
      done
    '';
  };

  # WireGuard replaces Tailscale for remote access to the private networks.
  services.tailscale.enable = false;

  # Enable bluetooth
  hardware.bluetooth = {
    enable = true;
    powerOnBoot = true;
  };

  services.pcscd.enable = true;

  # Firmware update support via fwupdmgr/LVFS.
  services.fwupd.enable = true;

  # Start cooling earlier on AC power while retaining a quieter battery curve.
  hardware.fw-fanctrl = {
    enable = true;
    config = {
      defaultStrategy = "cool-balanced";
      strategyOnDischarging = "lazy";
      strategies."cool-balanced" = {
        fanSpeedUpdateFrequency = 2;
        movingAverageInterval = 5;
        speedCurve = [
          {
            temp = 0;
            speed = 20;
          }
          {
            temp = 40;
            speed = 25;
          }
          {
            temp = 50;
            speed = 40;
          }
          {
            temp = 60;
            speed = 60;
          }
          {
            temp = 70;
            speed = 80;
          }
          {
            temp = 78;
            speed = 100;
          }
        ];
      };
    };
  };

  # Periodic SSD/NVMe trim.
  services.fstrim.enable = true;

  # Set your time zone.
  time.timeZone = "America/New_York";

  # Select internationalisation properties.
  i18n.defaultLocale = "en_US.UTF-8";

  i18n.extraLocaleSettings = {
    LC_ADDRESS = "en_US.UTF-8";
    LC_IDENTIFICATION = "en_US.UTF-8";
    LC_MEASUREMENT = "en_US.UTF-8";
    LC_MONETARY = "en_US.UTF-8";
    LC_NAME = "en_US.UTF-8";
    LC_NUMERIC = "en_US.UTF-8";
    LC_PAPER = "en_US.UTF-8";
    LC_TELEPHONE = "en_US.UTF-8";
    LC_TIME = "en_US.UTF-8";
  };

  # Configure keymap in X11
  services.xserver.xkb = {
    layout = "us";
    variant = "";
  };

  # Define a user account. Don't forget to set a password with ‘passwd’.
  users.users.${primaryUser} = {
    isNormalUser = true;
    description = "Charles Deane";
    extraGroups = [
      "networkmanager"
      "wheel"
      "docker"
    ];
  };

  # Allow unfree packages
  nixpkgs.config.allowUnfree = true;

  # Enable flakes
  nix.settings.experimental-features = [
    "nix-command"
    "flakes"
  ];
  nix.settings.netrc-file = config.sops.secrets.rex-netrc.path;

  nix.gc = {
    automatic = true;
    dates = "Sun *-*-* 03:00:00";
    options = "--delete-older-than 7d";
    randomizedDelaySec = "45min";
  };

  nix.optimise = {
    automatic = true;
    dates = "Sun *-*-* 05:00:00";
  };

  # Enable gnome keyring
  services.gnome.gnome-keyring.enable = true;
  security.pam.services.sddm.enableGnomeKeyring = true;

  # Dbus enablement
  services.dbus.enable = true;
  security.polkit.enable = true;

  # Gnupg enablement
  programs.gnupg.agent = {
    enable = true;
    pinentryPackage = pkgs.pinentry-curses;
  };

  # Enable Ozone Wayland support in Chromium and Electron apps
  environment.sessionVariables.NIXOS_OZONE_WL = "1";

  # Enable CUPS and its graphical administration interface.
  services.printing.enable = true;
  programs.system-config-printer.enable = true;

  hardware.printers = {
    ensurePrinters = [
      {
        name = "HP_M283fdw";
        description = "HP Color LaserJet MFP M283fdw";
        deviceUri = "ipp://192.168.1.215/ipp/print";
        model = "everywhere";
      }
    ];
    ensureDefaultPrinter = "HP_M283fdw";
  };

  systemd.services.ensure-printers = {
    after = [ "network-online.target" ];
    wants = [ "network-online.target" ];
    unitConfig.StartLimitIntervalSec = 0;
    serviceConfig = {
      Restart = "on-failure";
      RestartSec = "15s";
    };
  };

  # Removable drive support
  services.udisks2.enable = true;
  services.gvfs.enable = true;

  # Enable sound with pipewire
  services.pulseaudio.enable = false;
  security.rtkit.enable = true;
  services.pipewire = {
    enable = true;
    alsa.enable = true;
    alsa.support32Bit = true;
    pulse.enable = true;
  };

  # List packages installed in system profile. To search, run:
  # $ nix search wget
  environment.systemPackages = with pkgs; [
    cider-2

    # Network utilities
    curl
    wget

    # Storage utilities
    iotop
    lm_sensors
    nfs-utils
    nvme-cli
    smartmontools
    sysstat

    # System authentication and archives
    gnupg
    openbao
    openssl
    pinentry-curses
    unzip
    zip
    p7zip
    unrar

    # Desktop/session infrastructure
    hyprpolkitagent
    elegantSddm
    sddmUserIcon
  ];

  # Compatibility for binaries downloaded outside Nix ecosystem
  # including npm/bun/cargo/python tooling
  programs.nix-ld = {
    enable = true;
  };

  fonts = {
    packages = with pkgs; [
      hack-font
      nerd-fonts.hack
      nerd-fonts.fira-code
    ];

    fontconfig = {
      enable = true;

      defaultFonts = {
        monospace = [ "Hack" ];
      };
    };
  };

  # Some programs need SUID wrappers, can be configured further or are
  # started in user sessions.
  # programs.mtr.enable = true;
  # programs.gnupg.agent = {
  #   enable = true;
  #   enableSSHSupport = true;
  # };

  # List services that you want to enable:

  # Enable hyprland
  programs.hyprland = {
    enable = true;
    withUWSM = true;
    xwayland.enable = true;
  };

  # Enable SDDM
  services.displayManager.sddm = {
    enable = true;
    wayland.enable = true;
    theme = "Elegant";
    extraPackages = [ pkgs.kdePackages.qt5compat ];
    settings.General.GreeterEnvironment = "QML_DISABLE_DISK_CACHE=1";
  };

  systemd.tmpfiles.rules = [
    "D /var/lib/sddm/.cache 0700 sddm sddm -"
  ];
  services.displayManager.defaultSession = "hyprland-uwsm";

  # XDG Portal
  xdg.portal = {
    enable = true;
    extraPortals = with pkgs; [
      xdg-desktop-portal-hyprland
      xdg-desktop-portal-gtk
    ];
  };

  # OCI container virtualization
  virtualisation.podman.enable = true;
  virtualisation.docker.enable = true;

  # Enable zsh
  programs.zsh.enable = true;
  users.defaultUserShell = pkgs.zsh;
  # Enable the OpenSSH daemon.
  # services.openssh.enable = true;

  # Open ports in the firewall.
  # networking.firewall.allowedTCPPorts = [ ... ];
  # networking.firewall.allowedUDPPorts = [ ... ];
  # Or disable the firewall altogether.
  # networking.firewall.enable = false;

  # This value determines the NixOS release from which the default
  # settings for stateful data, like file locations and database versions
  # on your system were taken. It‘s perfectly fine and recommended to leave
  # this value at the release version of the first install of this system.
  # Before changing this value read the documentation for this option
  # (e.g. man configuration.nix or on https://nixos.org/nixos/options.html).
  system.stateVersion = "26.05"; # Did you read the comment?
}
