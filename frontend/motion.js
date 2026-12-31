/* Student Skill Token (SST) — Editorial Motion & Micro-Interactions
 * Zero external dependencies. Respects prefers-reduced-motion.
 * Does not interfere with ethers.js / MetaMask logic in app.js.
 */

(function () {
  "use strict";

  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initHeaderScrollState() {
    const header = document.querySelector(".site-header");
    const progressEl = document.getElementById("scrollProgressLine");
    if (!header) return;

    let ticking = false;
    function update() {
      const y = window.scrollY || window.pageYOffset || 0;
      header.classList.toggle("is-scrolled", y > 28);

      if (progressEl) {
        const docH =
          document.documentElement.scrollHeight -
          document.documentElement.clientHeight;
        const pct = docH > 0 ? Math.min(100, Math.max(0, (y / docH) * 100)) : 0;
        progressEl.style.transform = `scaleX(${pct / 100})`;
      }
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function initMobileMenu() {
    const toggle = document.getElementById("mobileNavToggle");
    const nav = document.getElementById("primaryNav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.classList.toggle("is-active", open);
    });

    nav.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.classList.remove("is-active");
      });
    });
  }

  function initHeroEntrance() {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    if (prefersReduced) {
      hero.classList.add("is-ready");
      return;
    }
    requestAnimationFrame(() => {
      setTimeout(() => hero.classList.add("is-ready"), 40);
    });
  }

  function initScrollReveals() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!items.length) return;

    if (prefersReduced || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            const delay = el.getAttribute("data-reveal-delay");
            if (delay) el.style.transitionDelay = `${delay}ms`;
            el.classList.add("is-revealed");
            observer.unobserve(el);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    items.forEach((el) => observer.observe(el));
  }

  function initParallax() {
    if (prefersReduced) return;
    const parallaxEls = document.querySelectorAll("[data-parallax]");
    if (!parallaxEls.length) return;

    let ticking = false;
    function update() {
      const y = window.scrollY || window.pageYOffset || 0;
      parallaxEls.forEach((el) => {
        const speed = parseFloat(el.getAttribute("data-parallax")) || 0.12;
        const rect = el.getBoundingClientRect();
        const offset = rect.top + y;
        const delta = (y - offset) * speed;
        el.style.setProperty("--px-y", `${delta.toFixed(1)}px`);
      });
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function initPointerGlow() {
    if (prefersReduced) return;
    const hero = document.querySelector(".hero");
    const tiltCard = document.querySelector("[data-tilt]");
    if (!hero || !tiltCard) return;

    hero.addEventListener(
      "pointermove",
      (e) => {
        const rect = hero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        tiltCard.style.setProperty("--tilt-x", `${(-ny * 6).toFixed(2)}deg`);
        tiltCard.style.setProperty("--tilt-y", `${(nx * 6).toFixed(2)}deg`);
      },
      { passive: true }
    );

    hero.addEventListener("pointerleave", () => {
      tiltCard.style.setProperty("--tilt-x", "0deg");
      tiltCard.style.setProperty("--tilt-y", "0deg");
    });
  }

  function initMagneticButtons() {
    if (prefersReduced) return;
    document.querySelectorAll("[data-magnetic]").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  function initSmoothNavigation() {
    document.querySelectorAll("[data-jump-tab]").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        const tabId = trigger.getAttribute("data-jump-tab");
        if (!tabId) return;
        e.preventDefault();
        const targetTabBtn = document.querySelector(`.nav-tab[data-tab="${tabId}"]`);
        if (targetTabBtn) targetTabBtn.click();
        const ws = document.getElementById("workspace");
        if (ws) {
          ws.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
        }
      });
    });

    // When clicking a top nav tab while still on the hero, smoothly reveal the workspace
    document.querySelectorAll(".site-header .nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ws = document.getElementById("workspace");
        if (ws && window.scrollY < ws.offsetTop - 220) {
          ws.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
        }
      });
    });

    const connectHeroBtn = document.getElementById("heroConnectBtn");
    if (connectHeroBtn) {
      connectHeroBtn.addEventListener("click", () => {
        const realBtn = document.getElementById("connectBtn");
        if (realBtn && !realBtn.classList.contains("hidden")) {
          realBtn.click();
        } else {
          const ws = document.getElementById("workspace");
          if (ws) ws.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
        }
      });
    }
  }

  function initRevealObserverForDynamicPathway() {
    const pathwayList = document.getElementById("pathwayList");
    if (!pathwayList || !("MutationObserver" in window)) return;

    const mo = new MutationObserver(() => {
      pathwayList.querySelectorAll(".milestone-row").forEach((row, i) => {
        if (!row.classList.contains("is-mounted")) {
          row.style.animationDelay = `${i * 55}ms`;
          row.classList.add("is-mounted");
        }
      });
    });
    mo.observe(pathwayList, { childList: true });
  }

  function initThemeToggle() {
    const btn = document.getElementById("themeToggleBtn");
    const label = document.getElementById("themeToggleLabel");
    if (!btn) return;

    function applyTheme(theme) {
      const mode = theme === "light" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", mode);
      try {
        localStorage.setItem("sst_theme", mode);
      } catch {
        // Ignore storage errors
      }
      const isLight = mode === "light";
      btn.setAttribute("aria-pressed", String(isLight));
      btn.setAttribute(
        "aria-label",
        isLight ? "Switch to dark mode" : "Switch to bright mode"
      );
      if (label) {
        label.textContent = isLight ? "Dark" : "Bright";
      }
    }

    const current =
      document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current);

    btn.addEventListener("click", () => {
      const active =
        document.documentElement.getAttribute("data-theme") === "light"
          ? "light"
          : "dark";
      applyTheme(active === "light" ? "dark" : "light");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initThemeToggle();
    initHeaderScrollState();
    initMobileMenu();
    initHeroEntrance();
    initScrollReveals();
    initParallax();
    initPointerGlow();
    initMagneticButtons();
    initSmoothNavigation();
    initRevealObserverForDynamicPathway();
  });
})();
