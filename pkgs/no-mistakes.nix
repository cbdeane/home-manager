{
  lib,
  stdenv,
  fetchurl,
  autoPatchelfHook,
}:

stdenv.mkDerivation (finalAttrs: {
  pname = "no-mistakes";
  version = "1.84.0";

  src = fetchurl {
    url = "https://github.com/kunchenguid/no-mistakes/releases/download/v${finalAttrs.version}/no-mistakes-v${finalAttrs.version}-linux-amd64.tar.gz";
    hash = "sha256-sPuKnfQSxfofuSo1hP+h1NW01uDRc476L4uIMg+L8cI=";
  };

  sourceRoot = ".";
  nativeBuildInputs = [ autoPatchelfHook ];

  installPhase = ''
    runHook preInstall
    install -Dm755 no-mistakes "$out/bin/no-mistakes"
    runHook postInstall
  '';

  meta = {
    description = "AI-driven validation gate for Git pushes";
    homepage = "https://github.com/kunchenguid/no-mistakes";
    license = lib.licenses.mit;
    mainProgram = "no-mistakes";
    platforms = [ "x86_64-linux" ];
  };
})
