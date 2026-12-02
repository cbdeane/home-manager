{
  lib,
  buildNpmPackage,
  fetchurl,
  makeWrapper,
  nodejs,
  tmux,
  writableTmpDirAsHomeHook,
  versionCheckHook,
}:

buildNpmPackage (finalAttrs: {
  pname = "openrig";
  version = "0.6.14";

  src = fetchurl {
    url = "https://registry.npmjs.org/@openrig/cli/-/cli-${finalAttrs.version}.tgz";
    hash = "sha512-NVG3qEe1xTbG/5Edurf288AUNFw6swN4v72cGg8Ekh9jaZXD7+pen8Diak2RFTNMj3YPoRcLRI1s6gZx6wwrgg==";
  };

  sourceRoot = "package";
  npmDepsHash = "sha256-0F5uIMQTeziYAIYZc7yXpZkTI/E/tuOoLLBph9rD4fs=";
  postPatch = ''
    cp ${./openrig-package-lock.json} package-lock.json
    ${lib.getExe nodejs} -e '
      const fs = require("fs");
      const p = JSON.parse(fs.readFileSync("package.json", "utf8"));
      delete p.devDependencies;
      delete p.scripts;
      fs.writeFileSync("package.json", JSON.stringify(p, null, 2) + "\n");
    '
  '';
  nativeBuildInputs = [ makeWrapper ];
  dontNpmBuild = true;

  postFixup = ''
    wrapProgram $out/bin/rig --prefix PATH : ${lib.makeBinPath [ tmux ]}
    wrapProgram $out/bin/openrig-tui --prefix PATH : ${lib.makeBinPath [ tmux ]}
  '';

  doInstallCheck = true;
  nativeInstallCheckInputs = [ writableTmpDirAsHomeHook versionCheckHook ];
  versionCheckKeepEnvironment = [ "HOME" ];
  versionCheckProgram = "${placeholder "out"}/bin/rig";
  versionCheckProgramArg = "--version";
  installCheckPhase = ''
    runHook preInstallCheck
    $versionCheckProgram $versionCheckProgramArg | grep -F '${finalAttrs.version}'
    ${lib.getExe nodejs} -e '
      const Database = require(process.env.out + "/lib/node_modules/@openrig/cli/node_modules/better-sqlite3");
      const db = new Database(":memory:");
      if (db.prepare("select 1 as value").get().value !== 1) process.exit(1);
      db.close();
    '
    runHook postInstallCheck
  '';

  meta = {
    description = "Local-first control plane for persistent AI agent teams";
    homepage = "https://openrig.dev";
    license = lib.licenses.asl20;
    mainProgram = "rig";
    platforms = [ "x86_64-linux" ];
  };
})
