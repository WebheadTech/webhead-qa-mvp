/**
 * NTBHA accessibility remediation layer.
 *
 * Designed for a site-wide JavaScript snippet in WPCode Lite. The script is
 * idempotent and only adds accessibility metadata or removes duplicate IDs
 * from Elementor's non-interactive sticky-header spacer clone.
 */
(() => {
  const applyFixes = () => {
    document.querySelectorAll("#OhMDChatWidget-root iframe").forEach((frame) => {
      const src = frame.getAttribute("src") || "";
      let title = "NTBHA secure chat";
      if (src.includes("/button")) title = "Open NTBHA secure chat";
      else if (src.includes("/prompt")) title = "NTBHA secure chat prompt";
      frame.setAttribute("title", title);
    });

    document
      .querySelectorAll("img.e-page-transition--preloader:not([alt])")
      .forEach((image) => image.setAttribute("alt", ""));

    document.querySelectorAll(".elementor-sticky__spacer").forEach((spacer) => {
      spacer.setAttribute("aria-hidden", "true");
      spacer.removeAttribute("id");
      spacer.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    });

    document
      .querySelectorAll('svg[id="Layer_1"]')
      .forEach((icon) => icon.removeAttribute("id"));

    document
      .querySelectorAll(
        '.post-3142 > .elementor-post__card > .elementor-post__thumbnail__link'
      )
      .forEach((link) => {
        if (!link.getAttribute("aria-label")) {
          link.setAttribute(
            "aria-label",
            "Read: Congratulations to Kim Samples – MHFA Outreach Worker Star Award"
          );
        }
      });
  };

  const start = () => {
    applyFixes();
    new MutationObserver(applyFixes).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src"],
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
