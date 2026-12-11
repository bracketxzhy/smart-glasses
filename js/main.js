(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  var requested = new URLSearchParams(window.location.search).get("lang");
  var browserLanguage = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
  var currentLanguage = requested === "zh" || requested === "en"
    ? requested
    : (/^zh\b/i.test(browserLanguage) ? "zh" : "en");

  function translate(language) {
    currentLanguage = language;
    root.lang = language === "zh" ? "zh-CN" : "en";

    document.querySelectorAll("[data-en][data-zh]").forEach(function (element) {
      if (element.hasAttribute("data-typewriter")) return;
      element.textContent = element.getAttribute("data-" + language);
    });

    document.querySelectorAll("[data-en-alt][data-zh-alt]").forEach(function (element) {
      element.setAttribute("alt", element.getAttribute("data-" + language + "-alt"));
    });

    document.querySelectorAll("[data-en-label][data-zh-label]").forEach(function (element) {
      element.setAttribute("aria-label", element.getAttribute("data-" + language + "-label"));
    });

    document.querySelectorAll("[data-lang-toggle]").forEach(function (button) {
      button.textContent = language === "en" ? "中文" : "EN";
      button.setAttribute("aria-label", language === "en" ? "Switch to Chinese" : "切换为英文");
    });

    if (body.dataset.titleEn && body.dataset.titleZh) {
      document.title = body.dataset["title" + (language === "zh" ? "Zh" : "En")];
    }

    var description = document.querySelector('meta[name="description"]');
    if (description && body.dataset.descriptionEn && body.dataset.descriptionZh) {
      description.content = body.dataset["description" + (language === "zh" ? "Zh" : "En")];
    }

    document.querySelectorAll("[data-typewriter]").forEach(function (element) {
      var source = element.getAttribute("data-" + language) || "";
      var sourceNode = element.querySelector("[data-typewriter-source]");
      if (sourceNode) sourceNode.textContent = source;
      if (element._typewriterLanguage !== language) {
        element._typewriterLanguage = language;
        startTypewriter(element, source);
      }
    });
  }

  function startTypewriter(element, source) {
    var textNode = element.querySelector(".ant-typewriter-text");
    if (!textNode) return;
    if (element._typewriterFrame) window.cancelAnimationFrame(element._typewriterFrame);
    element.classList.remove("is-typed");
    var delay = Number(element.getAttribute("data-type-delay")) || 500;
    var startedAt = 0;
    var frame = 0;
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.classList.add("is-typing");
    if (reduceMotion) {
      textNode.textContent = source;
      element.classList.add("is-typed");
      return;
    }
    textNode.textContent = "";
    function draw(now) {
      if (!startedAt) startedAt = now + delay;
      var progress = Math.max(0, now - startedAt);
      var count = Math.min(source.length, Math.floor(progress / 38));
      textNode.textContent = source.slice(0, count);
      if (count < source.length) frame = element._typewriterFrame = window.requestAnimationFrame(draw);
      else {
        element.classList.remove("is-typing");
        element.classList.add("is-typed");
      }
    }
    frame = element._typewriterFrame = window.requestAnimationFrame(draw);
  }

  document.querySelectorAll("[data-lang-toggle]").forEach(function (button) {
    button.addEventListener("click", function () {
      translate(currentLanguage === "en" ? "zh" : "en");
    });
  });

  translate(currentLanguage);

  var header = document.querySelector("[data-header]");
  function updateHeader() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
  }
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  var menuToggle = document.querySelector("[data-menu-toggle]");
  var mobileMenu = document.querySelector("[data-mobile-menu]");
  function closeMenu() {
    body.classList.remove("menu-open");
    if (mobileMenu) mobileMenu.classList.remove("is-open");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
  }
  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      var open = !mobileMenu.classList.contains("is-open");
      mobileMenu.classList.toggle("is-open", open);
      body.classList.toggle("menu-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMenu();
    });
  }

  var revealElements = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revealElements.forEach(function (element) { observer.observe(element); });
  } else {
    revealElements.forEach(function (element) { element.classList.add("is-visible"); });
  }

  var film = document.querySelector("[data-film]");
  if (film) {
    var source = film.getAttribute("data-video-src");
    var playButton = film.querySelector("[data-play]");
    var status = film.querySelector("[data-film-status]");

    fetch(source, { method: "HEAD", cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Demo media unavailable");
        if (playButton) {
          playButton.addEventListener("click", function () {
            var video = document.createElement("video");
            video.className = "demo-video";
            video.src = source;
            video.controls = true;
            video.autoplay = true;
            video.playsInline = true;
            film.appendChild(video);
            film.classList.add("is-playing");
          });
        }
      })
      .catch(function () {
        film.classList.add("is-unavailable");
        if (status) status.hidden = false;
      });
  }

  var videoSection = document.querySelector(".ant-video-section");
  var videoShell = videoSection ? videoSection.querySelector(".ant-video-shell") : null;
  var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  function updateVideoScale() {
    if (!videoSection || !videoShell) return;
    if (motionPreference.matches) {
      videoShell.style.setProperty("--video-scale", "1");
      return;
    }
    var rect = videoShell.getBoundingClientRect();
    var viewport = window.innerHeight;
    var center = rect.top + rect.height / 2;
    var progress = Math.min(1, Math.max(0, (viewport - center) / (viewport * 0.65)));
    videoShell.style.setProperty("--video-scale", (0.86 + progress * 0.14).toFixed(4));
  }
  if (videoSection && videoShell) {
    updateVideoScale();
    window.addEventListener("scroll", updateVideoScale, { passive: true });
    window.addEventListener("resize", updateVideoScale, { passive: true });
    motionPreference.addEventListener("change", updateVideoScale);
  }

  var ribbon = document.querySelector(".ant-icon-ribbon");
  if (ribbon && !ribbon.dataset.repeated) {
    ribbon.dataset.repeated = "true";
    var original = Array.from(ribbon.children).map(function (child) { return child.outerHTML; }).join("");
    var addCopies = function () {
      while (ribbon.scrollWidth < window.innerWidth * 2.2 && ribbon.children.length < 80) {
        ribbon.insertAdjacentHTML("beforeend", original);
      }
      ribbon.style.setProperty("--ribbon-distance", "-" + (ribbon.scrollWidth / 2) + "px");
    };
    addCopies();
    window.addEventListener("resize", function () {
      ribbon.style.setProperty("--ribbon-distance", "-" + (ribbon.scrollWidth / 2) + "px");
    }, { passive: true });
  }
})();
