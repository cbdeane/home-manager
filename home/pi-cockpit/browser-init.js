// Keep the unauthenticated headless browser deterministic enough for research.
// This runs before a site's scripts (Playwright's addInitScript semantics).
(() => {
  const desktop = { width: 1280, height: 720 };

  // Chromium headless reports an 800x600 ozone screen even when Playwright's
  // viewport is larger. Responsive applications occasionally use screen.* in
  // addition to CSS viewport queries, so make both report the same desktop.
  for (const [name, value] of Object.entries({
    width: desktop.width,
    height: desktop.height,
    availWidth: desktop.width,
    availHeight: desktop.height,
  })) {
    try {
      Object.defineProperty(window.screen, name, { configurable: true, get: () => value });
    } catch (_) {
      // A browser release may make one of these accessors non-configurable.
    }
  }

  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}";
  const installStyle = () => {
    if (!document.getElementById("pi-public-browser-stable-motion")) {
      style.id = "pi-public-browser-stable-motion";
      document.documentElement.append(style);
    }
  };
  if (document.documentElement)
    installStyle();
  else
    document.addEventListener("DOMContentLoaded", installStyle, { once: true });
})();
