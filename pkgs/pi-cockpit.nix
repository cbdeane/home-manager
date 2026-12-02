{
  lib,
  buildNpmPackage,
  fetchFromGitHub,
  fetchurl,
  makeBinaryWrapper,
  makeWrapper,
  ripgrep,
  fd,
  stdenvNoCC,
  writableTmpDirAsHomeHook,
  versionCheckHook,
}:
let
  pi-coding-agent = buildNpmPackage (finalAttrs: {
    pname = "pi-coding-agent";
    version = "1.4.0";

    src = fetchFromGitHub {
      owner = "earendil-works";
      repo = "pi";
      tag = "v${finalAttrs.version}";
      hash = "sha256-N9NOpiiZTbOMDMV+CxvJAgtLjJJ1/8NJBGS0cFHkhsc=";
    };

    npmDepsHash = "sha256-aBzVz78IxZQlzPYC72Ufa2YFtkow6nZR24YBYZrv9W0=";

    # Upstream generates this catalog with network access and excludes it from
    # the source tree.  The matching published package contains the result.
    modelData = fetchurl {
      url = "https://registry.npmjs.org/@earendil-works/pi-ai/-/pi-ai-${finalAttrs.version}.tgz";
      hash = "sha256-tA4rqLtvwzKQj4uW6DfcLR/ftF65zTgvWu0RFGKYHjw=";
    };

    preConfigure = ''
      mkdir -p packages/ai/src/providers/data
      tar --extract --gzip --file=${finalAttrs.modelData} \
        --directory=packages/ai/src/providers/data \
        --strip-components=4 \
        package/dist/providers/data
    '';

    npmWorkspace = "packages/coding-agent";
    npmRebuildFlags = [ "--ignore-scripts" ];
    nativeBuildInputs = [ makeBinaryWrapper ];

    buildPhase = ''
      runHook preBuild
      npm run build:offline
      runHook postBuild
    '';

    dontNpmPrune = true;

    preInstall = ''
      npm prune --omit=dev --no-save
    '';

    postInstall = ''
      local nm="$out/lib/node_modules/pi-monorepo/node_modules"

      for ws in @earendil-works/chord:packages/chord \
                @earendil-works/pi-ai:packages/ai \
                @earendil-works/pi-agent-core:packages/agent \
                @earendil-works/pi-codemode:packages/codemode \
                @earendil-works/pi-durable:packages/durable \
                @earendil-works/pi-env:packages/env \
                @earendil-works/pi-mcp:packages/mcp \
                @earendil-works/pi-telemetry:packages/telemetry \
                @earendil-works/pi-tui:packages/tui; do
        IFS=: read -r pkg src <<< "$ws"
        rm "$nm/$pkg"
        cp -r "$src" "$nm/$pkg"
      done

      find "$nm" -type l -lname '*/packages/*' -delete
      find "$nm/.bin" -xtype l -delete
    '' + lib.optionalString stdenvNoCC.hostPlatform.isDarwin ''
      rm -rf \
        "$nm/@anthropic-ai/sandbox-runtime/dist/vendor/seccomp" \
        "$nm/@anthropic-ai/sandbox-runtime/vendor/seccomp"
    '';

    postFixup = ''
      wrapProgram $out/bin/pi --prefix PATH : ${lib.makeBinPath [ ripgrep fd ]} \
        --set-default PI_SKIP_VERSION_CHECK 1 \
        --set-default PI_TELEMETRY 0
    '';

    doInstallCheck = true;
    nativeInstallCheckInputs = [ writableTmpDirAsHomeHook versionCheckHook ];
    versionCheckKeepEnvironment = [ "HOME" ];
    versionCheckProgram = "${placeholder "out"}/bin/pi";
    versionCheckProgramArg = "--version";

    meta = {
      description = "Coding agent CLI";
      homepage = "https://pi.dev/";
      license = lib.licenses.mit;
      mainProgram = "pi";
      platforms = lib.platforms.linux;
    };
  });

  playwright-mcp = buildNpmPackage rec {
    pname = "playwright-mcp";
    version = "0.0.83";

    src = fetchFromGitHub {
      owner = "microsoft";
      repo = "playwright-mcp";
      tag = "v${version}";
      hash = "sha256-Pkm4kmnWgLX7wmPjL3hM3LWfkPwIVUoW3Wp/RHjX/hA=";
    };

    npmDepsHash = "sha256-+uDq8oXkxQK4SNXBNZFtd4zrun1MGeSMeiLHViaNqHY=";
    nativeBuildInputs = [ makeWrapper ];

    postInstall = ''
      wrapProgram $out/bin/playwright-mcp
    '';

    dontNpmBuild = true;

    meta = {
      description = "Playwright MCP server";
      homepage = "https://github.com/microsoft/playwright-mcp";
      license = lib.licenses.asl20;
      mainProgram = "playwright-mcp";
      platforms = lib.platforms.linux;
    };
  };
in
{
  inherit pi-coding-agent playwright-mcp;
}
