{
  description = "NixOS workstation";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

    home-manager = {
      url = "github:nix-community/home-manager/release-26.05";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    sops-nix = {
      url = "github:Mic92/sops-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    rex.url = "https://pkgs.superlogical.com/rex/nix/snapshot.tar.gz";

    astal = {
      url = "github:aylur/astal";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    ags = {
      url = "github:aylur/ags";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.astal.follows = "astal";
    };

    elephant = {
      url = "github:abenz1267/elephant";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    walker = {
      url = "github:abenz1267/walker";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.elephant.follows = "elephant";
    };
  };

  outputs =
    {
      self,
      nixpkgs,
      home-manager,
      ...
    }@inputs:
    let
      primaryUser = "char0";
    in
    {
      checks.x86_64-linux = {
        openrig = nixpkgs.legacyPackages.x86_64-linux.callPackage ./pkgs/openrig.nix { };
        no-mistakes = nixpkgs.legacyPackages.x86_64-linux.callPackage ./pkgs/no-mistakes.nix { };
        pi-cockpit-engineering-memory =
          let
            pkgs = nixpkgs.legacyPackages.x86_64-linux;
            piCockpit = pkgs.callPackage ./pkgs/pi-cockpit.nix { };
          in
          pkgs.runCommand "pi-cockpit-engineering-memory-tests" { nativeBuildInputs = [ pkgs.nodejs ]; } ''
            cp ${./home/pi-cockpit/engineering-memory/index.ts} index.ts
            cp ${./home/pi-cockpit/engineering-memory/index.test.ts} index.test.ts
            substituteInPlace index.ts \
              --replace-fail '@GIT@' '${pkgs.git}/bin/git' \
              --replace-fail '@SSH@' '${pkgs.openssh}/bin/ssh'
            ! grep -q '@GIT@\|@SSH@' index.ts
            mkdir node_modules
            for dependency in ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo/node_modules/*; do
              ln -s "$dependency" node_modules/
            done
            rm node_modules/@earendil-works
            mkdir node_modules/@earendil-works
            for dependency in ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo/node_modules/@earendil-works/*; do
              ln -s "$dependency" node_modules/@earendil-works/
            done
            ln -s ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo node_modules/@earendil-works/pi-coding-agent
            TEST_SHELL='${pkgs.writeShellScript "slow-git" "${pkgs.coreutils}/bin/sleep 10"}' \
              ${pkgs.nodejs}/bin/node --experimental-strip-types --test index.test.ts
            touch "$out"
          '';
        pi-cockpit-delegation-and-plan-mode =
          let
            pkgs = nixpkgs.legacyPackages.x86_64-linux;
            piCockpit = pkgs.callPackage ./pkgs/pi-cockpit.nix { };
          in
          pkgs.runCommand "pi-cockpit-delegation-and-plan-mode-tests" { nativeBuildInputs = [ pkgs.nodejs ]; } ''
            cp ${./home/pi-cockpit/openrig-delegate.ts} openrig-delegate.ts
            cp ${./home/pi-cockpit/openrig-delegate.test.ts} openrig-delegate.test.ts
            cp ${./home/pi-cockpit/plan-mode.ts} plan-mode.ts
            cp ${./home/pi-cockpit/plan-mode.test.ts} plan-mode.test.ts
            cp ${./home/pi-cockpit/dracula.json} dracula.json
            cp ${./home/pi-cockpit/dracula.test.ts} dracula.test.ts
            cp ${./home/pi-cockpit.nix} pi-cockpit-config.nix
            mkdir openrig-monitor
            cp ${./home/pi-cockpit/openrig-monitor/core.ts} openrig-monitor/core.ts
            cp ${./home/pi-cockpit/openrig-monitor/core.test.ts} openrig-monitor/core.test.ts
            cp ${./home/pi-cockpit/openrig-monitor/approval.ts} openrig-monitor/approval.ts
            cp ${./home/pi-cockpit/openrig-monitor/approval-io.ts} openrig-monitor/approval-io.ts
            cp ${./home/pi-cockpit/openrig-monitor/approval-io.test.ts} openrig-monitor/approval-io.test.ts
            cp ${./home/pi-cockpit/openrig-monitor/answer.ts} openrig-monitor/answer.ts
            cp ${./home/pi-cockpit/openrig-monitor/answer-io.ts} openrig-monitor/answer-io.ts
            cp ${./home/pi-cockpit/openrig-monitor/answer-choices.ts} openrig-monitor/answer-choices.ts
            cp ${./home/pi-cockpit/openrig-monitor/answer.test.ts} openrig-monitor/answer.test.ts
            cp ${./home/pi-cockpit/openrig-monitor/answer-io.test.ts} openrig-monitor/answer-io.test.ts
            cp ${./home/pi-cockpit/openrig-monitor/index.ts} openrig-monitor/index.ts
            cp ${./home/pi-cockpit/openrig-monitor/index.test.ts} openrig-monitor/index.test.ts
            substituteInPlace openrig-monitor/index.ts \
              --replace-fail '@SSH@' '${pkgs.openssh}/bin/ssh' \
              --replace-fail '@NOTIFY_SEND@' '${pkgs.libnotify}/bin/notify-send'
            ! grep -q '@SSH@\\|@NOTIFY_SEND@' openrig-monitor/index.ts
            mkdir node_modules
            for dependency in ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo/node_modules/*; do ln -s "$dependency" node_modules/; done
            rm node_modules/@earendil-works
            mkdir node_modules/@earendil-works
            for dependency in ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo/node_modules/@earendil-works/*; do ln -s "$dependency" node_modules/@earendil-works/; done
            ln -s ${piCockpit.pi-coding-agent}/lib/node_modules/pi-monorepo node_modules/@earendil-works/pi-coding-agent
            TEST_JQ='${pkgs.jq}/bin/jq' TEST_SHELL='${pkgs.runtimeShell}' \
              ${pkgs.nodejs}/bin/node --experimental-strip-types --test openrig-delegate.test.ts plan-mode.test.ts dracula.test.ts openrig-monitor/core.test.ts openrig-monitor/index.test.ts openrig-monitor/approval-io.test.ts openrig-monitor/answer.test.ts openrig-monitor/answer-io.test.ts
            touch "$out"
          '';
      };

      nixosConfigurations.nixos = nixpkgs.lib.nixosSystem {
        system = "x86_64-linux";

        specialArgs = {
          inherit inputs primaryUser;
        };

        modules = [
          ./configuration.nix

           inputs.sops-nix.nixosModules.sops

          inputs.rex.nixosModules.default

          home-manager.nixosModules.home-manager

          {
            home-manager.useGlobalPkgs = true;
            home-manager.useUserPackages = true;
            home-manager.backupFileExtension = "hm-backup";

            home-manager.extraSpecialArgs = {
              inherit inputs primaryUser;
            };

            home-manager.users.${primaryUser} = import ./home;
          }
        ];
      };
    };
}
