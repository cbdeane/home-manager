{ config, ... }:

{
  sops.secrets = {
    sshArturo = {
      sopsFile = ../encrypted/ssh-arturo.enc;
      format = "binary";
      mode = "0600";
    };
    sshBeelink = {
      sopsFile = ../encrypted/ssh-beelink.enc;
      format = "binary";
      mode = "0600";
    };
    sshNtfy = {
      sopsFile = ../encrypted/ssh-ntfy.enc;
      format = "binary";
      mode = "0600";
    };
    sshGitHub = {
      sopsFile = ../encrypted/ssh-github.enc;
      format = "binary";
      mode = "0600";
    };
    sshGitLab = {
      sopsFile = ../encrypted/ssh-gitlab.enc;
      format = "binary";
      mode = "0600";
    };
    sshSelfHostedGitLab = {
      sopsFile = ../encrypted/ssh-self-hosted-gitlab.enc;
      format = "binary";
      mode = "0600";
    };
    sshOpenRigFleet = {
      sopsFile = ../encrypted/ssh-openrig-fleet.enc;
      format = "binary";
      mode = "0600";
    };
    sshCiRunners = {
      sopsFile = ../encrypted/ssh-ci-runners.enc;
      format = "binary";
      mode = "0600";
    };
    sshKnownHosts = {
      sopsFile = ../encrypted/ssh-known-hosts.enc;
      format = "binary";
      mode = "0600";
    };
  };

  programs.ssh = {
    enable = true;
    enableDefaultConfig = false;
    settings = {
      "*" = {
        AddKeysToAgent = "no";
        Compression = false;
        ForwardAgent = false;
        HashKnownHosts = false;
        ServerAliveCountMax = 3;
        ServerAliveInterval = 0;
        UserKnownHostsFile = config.sops.secrets.sshKnownHosts.path;
      };
      "github.com" = {
        User = "git";
        IdentityFile = config.sops.secrets.sshGitHub.path;
        IdentitiesOnly = true;
      };
      "gitlab.com" = {
        User = "git";
        IdentityFile = config.sops.secrets.sshGitLab.path;
        IdentitiesOnly = true;
      };
      "self-hosted-gitlab gitlab.luhono.com" = {
        HostName = "gitlab.luhono.com";
        User = "git";
        IdentityFile = config.sops.secrets.sshSelfHostedGitLab.path;
        IdentitiesOnly = true;
      };
      "ci-runner-0005 ci-runner-0005.pacific.luhono.com" = {
        HostName = "ci-runner-0005.pacific.luhono.com";
        User = "ops";
        IdentityFile = config.sops.secrets.sshCiRunners.path;
        IdentitiesOnly = true;
      };
      "ci-runner-0006 ci-runner-0006.pacific.luhono.com" = {
        HostName = "ci-runner-0006.pacific.luhono.com";
        User = "ops";
        IdentityFile = config.sops.secrets.sshCiRunners.path;
        IdentitiesOnly = true;
      };
      "proxmox*" = {
        User = "root";
        IdentityFile = config.sops.secrets.sshBeelink.path;
        IdentitiesOnly = true;
      };
      rig-worker1 = {
        HostName = "10.0.77.101";
        User = "char0";
        IdentityFile = config.sops.secrets.sshOpenRigFleet.path;
        IdentitiesOnly = true;
      };
      rig-worker2 = {
        HostName = "10.0.77.102";
        User = "char0";
        IdentityFile = config.sops.secrets.sshOpenRigFleet.path;
        IdentitiesOnly = true;
      };
      rig-worker3 = {
        HostName = "10.0.77.103";
        User = "char0";
        IdentityFile = config.sops.secrets.sshOpenRigFleet.path;
        IdentitiesOnly = true;
      };
      rig-control = {
        HostName = "10.0.77.104";
        User = "char0";
        IdentityFile = config.sops.secrets.sshOpenRigFleet.path;
        IdentitiesOnly = true;
      };
      arturo = {
        HostName = "arturo";
        User = "root";
        IdentityFile = config.sops.secrets.sshArturo.path;
        IdentitiesOnly = true;
      };
      beelink = {
        HostName = "beelink";
        User = "root";
        IdentityFile = config.sops.secrets.sshBeelink.path;
        IdentitiesOnly = true;
      };
      ntfy = {
        HostName = "ntfy";
        User = "ubuntu";
        IdentityFile = config.sops.secrets.sshNtfy.path;
        IdentitiesOnly = true;
      };
    };
  };
}
