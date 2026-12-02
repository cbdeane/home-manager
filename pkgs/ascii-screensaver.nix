{
  rustPlatform,
}:

rustPlatform.buildRustPackage {
  pname = "ascii-screensaver";
  version = "0.1.0";

  src = ../screensavers;
  cargoHash = "sha256-3DHbu7zFSt8VbFyXeMHUVdkBIcIGtLSdXN/znqWrXhM=";
}
