(function () {
  const cfg = window.ROUGHTRIM_SITE_CONFIG || {};

  // Hydrate dynamic site links & labels from site-config.js
  function showToast(msg) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("visible");
    window.clearTimeout(el._timer);
    el._timer = window.setTimeout(() => el.classList.remove("visible"), 3400);
  }

  document.querySelectorAll("[data-version]").forEach((el) => {
    if (cfg.version) el.textContent = "v" + cfg.version;
  });

  document.querySelectorAll("[data-support-email]").forEach((el) => {
    const email = cfg.supportEmail || "bilibili4569012@gmail.com";
    if (el.tagName === "A") el.href = "mailto:" + email;
    if (el.dataset.fillText !== "false") el.textContent = email;
  });

  document.querySelectorAll("[data-download-link]").forEach((el) => {
    if (cfg.downloadURL) el.href = cfg.downloadURL;
    if (!cfg.downloadLive) {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        showToast(
          "Notarized DMG (" +
            (cfg.dmgFilename || "RoughTrim.dmg") +
            ") is being finalized. Check back shortly!"
        );
      });
    }
  });

  // Privacy-preserving, in-memory-only attribution allowlist (no cookies, no localStorage).
  // Only safe campaign/affiliate params are forwarded to Creem checkout; never PII or secrets.
  const SAFE_ATTRIBUTION_KEYS = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "aff",
    "affiliate",
    "via",
    "creem_ref"
  ];
  const LOCAL_FRIEND_CODE_RE = /^(RT|CB)-[A-Z0-9]{6}$/i;
  const SAFE_VALUE_RE = /^[A-Za-z0-9._-]{1,64}$/;

  function collectSafeAttributionParams() {
    const out = new URLSearchParams();
    try {
      const incoming = new URLSearchParams(window.location.search || "");
      SAFE_ATTRIBUTION_KEYS.forEach((key) => {
        const val = (incoming.get(key) || "").trim();
        if (val && SAFE_VALUE_RE.test(val)) {
          out.set(key, val);
        }
      });
      // Forward `ref` only when it is NOT a local in-app friend invite code (RT-/CB-XXXXXX).
      const refVal = (incoming.get("ref") || "").trim();
      if (refVal && SAFE_VALUE_RE.test(refVal) && !LOCAL_FRIEND_CODE_RE.test(refVal)) {
        out.set("ref", refVal);
      }
    } catch (_) {}
    return out;
  }

  function buildCheckoutHref(baseURL, safeParams, placement) {
    if (!baseURL || baseURL.startsWith("#")) return baseURL;
    try {
      const url = new URL(baseURL);
      if (!url.hostname.toLowerCase().endsWith("creem.io")) return baseURL;
      safeParams.forEach((val, key) => {
        if (!url.searchParams.has(key)) {
          url.searchParams.set(key, val);
        }
        // Creem Payment Links consume `metadata[key]` server-side into checkout/order/webhook metadata.
        const metaKey = "metadata[" + key + "]";
        if (!url.searchParams.has(metaKey)) {
          url.searchParams.set(metaKey, val);
        }
      });
      if (placement) {
        if (!url.searchParams.has("utm_content")) {
          url.searchParams.set("utm_content", placement);
        }
        if (!url.searchParams.has("metadata[utm_content]")) {
          url.searchParams.set("metadata[utm_content]", placement);
        }
        if (!url.searchParams.has("metadata[placement]")) {
          url.searchParams.set("metadata[placement]", placement);
        }
      }
      return url.toString();
    } catch (_) {
      return baseURL;
    }
  }

  const safeAttribution = collectSafeAttributionParams();

  document.querySelectorAll("[data-checkout-link]").forEach((el, idx) => {
    if (cfg.checkoutURL) {
      const placement = el.dataset.placement || (el.closest("header")
        ? "nav_buy"
        : el.closest(".hero")
          ? "hero_buy"
          : el.closest("#pricing")
            ? "pricing_buy"
            : "site_buy_" + (idx + 1));
      el.href = buildCheckoutHref(cfg.checkoutURL, safeAttribution, placement);
    }
    if (!cfg.checkoutLive) {
      el.addEventListener("click", (e) => {
        if (cfg.checkoutURL === "#pricing") return;
        e.preventDefault();
        showToast("Creem checkout opens once product review is complete.");
      });
    }
  });

  document.querySelectorAll("[data-affiliate-link]").forEach((el) => {
    if (cfg.affiliateURL) el.href = cfg.affiliateURL;
  });

  // Interactive Studio Preview Window
  const studioWindow = document.getElementById("studio-window");
  if (studioWindow) {
    const speakerScene = document.getElementById("speaker-scene");
    const captionOverlay = document.getElementById("caption-overlay");
    const lufsLabel = document.getElementById("lufs-label");
    const lufsFill = document.getElementById("lufs-fill");
    const hudDuration = document.getElementById("hud-duration");
    const hudMode = document.getElementById("hud-mode");
    const waveBars = document.getElementById("waveform-bars");

    const state = {
      studioMode: true,
      punchIn: true,
      voicePolish: true,
      captions: true,
      captionStyle: "creator-bold"
    };

    // Build crisp static waveform preview bars representing speech, silences, and filler cuts
    if (waveBars) {
      const pattern = [
        { h: 24, t: "s" }, { h: 42, t: "s" }, { h: 66, t: "s" }, { h: 52, t: "s" },
        { h: 14, t: "c" }, { h: 12, t: "c" }, { h: 10, t: "c" },
        { h: 58, t: "s" }, { h: 82, t: "s" }, { h: 74, t: "s" }, { h: 48, t: "s" },
        { h: 38, t: "f" }, { h: 44, t: "f" }, { h: 14, t: "c" },
        { h: 64, t: "s" }, { h: 90, t: "s" }, { h: 70, t: "s" }, { h: 54, t: "s" },
        { h: 12, t: "c" }, { h: 10, t: "c" }, { h: 13, t: "c" }, { h: 10, t: "c" },
        { h: 46, t: "s" }, { h: 76, t: "s" }, { h: 86, t: "s" }, { h: 62, t: "s" },
        { h: 36, t: "f" }, { h: 16, t: "c" },
        { h: 68, t: "s" }, { h: 84, t: "s" }, { h: 56, t: "s" }, { h: 38, t: "s" },
        { h: 12, t: "c" }, { h: 60, t: "s" }, { h: 78, t: "s" }, { h: 44, t: "s" }
      ];
      pattern.forEach((b) => {
        const div = document.createElement("div");
        div.className =
          "wave-bar" + (b.t === "c" ? " cut" : b.t === "f" ? " filler" : "");
        div.style.height = b.h + "%";
        waveBars.appendChild(div);
      });
    }

    function renderStudio() {
      studioWindow.classList.toggle("raw-mode", !state.studioMode);
      const isActivePunch = state.studioMode && state.punchIn;
      const isActiveVoice = state.studioMode && state.voicePolish;
      const isActiveCaptions = state.studioMode && state.captions;

      if (speakerScene) speakerScene.classList.toggle("punched-in", isActivePunch);
      if (captionOverlay) {
        captionOverlay.classList.toggle("hidden", !isActiveCaptions);
        captionOverlay.dataset.style = state.captionStyle;
      }
      if (lufsLabel) {
        lufsLabel.textContent = isActiveVoice ? "-14.0 LUFS" : "-21.8 LUFS (Raw)";
        lufsLabel.style.color = isActiveVoice ? "var(--emerald)" : "var(--amber)";
      }
      if (lufsFill) {
        lufsFill.classList.toggle("raw", !isActiveVoice);
      }
      if (hudDuration) {
        hudDuration.textContent = state.studioMode
          ? "09:42 • -32% CUT"
          : "14:20 • RAW";
        hudDuration.className = state.studioMode ? "hud-pill emerald" : "hud-pill amber";
      }
      if (hudMode) {
        hudMode.textContent = state.studioMode
          ? isActivePunch
            ? "STUDIO • PUNCH-IN 112%"
            : "STUDIO • 100% FRAME"
          : "ORIGINAL SOURCE";
      }
    }

    studioWindow.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.studioMode = btn.dataset.mode === "studio";
        studioWindow.querySelectorAll("[data-mode]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderStudio();
      });
    });

    studioWindow.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggle;
        state[key] = !state[key];
        if (!state.studioMode && state[key]) {
          state.studioMode = true;
          studioWindow.querySelectorAll("[data-mode]").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === "studio");
          });
        }
        btn.setAttribute("aria-checked", String(state[key]));
        renderStudio();
      });
    });

    studioWindow.querySelectorAll("[data-caption-style]").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.captionStyle = pill.dataset.captionStyle;
        state.captions = true;
        state.studioMode = true;
        const capToggle = studioWindow.querySelector('[data-toggle="captions"]');
        if (capToggle) capToggle.setAttribute("aria-checked", "true");
        studioWindow.querySelectorAll("[data-mode]").forEach((b) => {
          b.classList.toggle("active", b.dataset.mode === "studio");
        });
        studioWindow.querySelectorAll("[data-caption-style]").forEach((p) => {
          p.classList.toggle("active", p === pill);
        });
        renderStudio();
      });
    });

    renderStudio();
  }

  // Interactive Savings Calculator
  const monthsSlider = document.getElementById("months-slider");
  if (monthsSlider) {
    const monthsLabel = document.getElementById("months-label");
    const saveGling = document.getElementById("save-gling");
    const saveDescript = document.getElementById("save-descript");
    const oneTime = Number(cfg.priceUSD || 39);

    function updateSavings() {
      const months = Number(monthsSlider.value);
      const glingCost = months * 15; // Midpoint of Gling $10–$20/mo
      const descriptCost = months * 35;
      if (monthsLabel) monthsLabel.textContent = months + " months";
      if (saveGling) saveGling.textContent = "$" + Math.max(0, glingCost - oneTime);
      if (saveDescript)
        saveDescript.textContent = "$" + Math.max(0, descriptCost - oneTime);
    }

    monthsSlider.addEventListener("input", updateSavings);
    updateSavings();
  }
})();
