(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  var requested = new URLSearchParams(window.location.search).get("lang");
  var currentLanguage = requested === "zh" ? "zh" : "en";

  function translate(language) {
    currentLanguage = language;
    root.lang = language === "zh" ? "zh-CN" : "en";

    document.querySelectorAll('a[href*=".html"]').forEach(function (link) {
      var target = new URL(link.href);
      if (target.origin !== location.origin) return;
      if (language === "zh") target.searchParams.set("lang", language);
      else target.searchParams.delete("lang");
      link.href = target.href;
    });

    document.querySelectorAll("[data-en][data-zh]").forEach(function (element) {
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

    prepareTyping();
  }

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var applicationQueue = [];
  var typingObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      typingObserver.unobserve(entry.target);
      if (entry.target.closest(".ant-use-case-grid")) {
        applicationQueue.push(entry.target);
        if (applicationQueue.length === 1) typeApplication();
      } else {
        startTypewriter(entry.target);
      }
    });
  }, { threshold: 0.2 });

  function typeApplication() {
    startTypewriter(applicationQueue[0], function () {
      applicationQueue.shift();
      if (applicationQueue.length) typeApplication();
    });
  }

  function prepareTyping() {
    typingObserver.disconnect();
    applicationQueue.length = 0;
    var headings = document.querySelectorAll("[data-typewriter]");
    headings.forEach(function (heading) {
      clearTimeout(heading._typingTimer);
      heading.classList.remove("is-typing", "is-typed");
      var lines = heading.querySelectorAll(".ant-hero-title-line");
      var parts = lines.length ? Array.from(lines) : [heading];
      var label = parts.map(function (part) { return part.textContent; }).join(currentLanguage === "zh" ? "" : " ");
      heading.setAttribute("aria-label", label);
      parts.forEach(function (part) {
        var content = part.textContent;
        if (motion.matches) {
          part.textContent = content;
          return;
        }
        // Keep the full text in flow so wrapping and centering stay fixed.
        var fragment = document.createDocumentFragment();
        Array.from(content).forEach(function (character) {
          if (character === " ") {
            fragment.append(" ");
            return;
          }
          var glyph = document.createElement("span");
          glyph.className = "ant-glyph";
          glyph.textContent = character;
          fragment.append(glyph);
        });
        part.replaceChildren(fragment);
      });
    });
    if (motion.matches || !headings.length) return;
    // Finish font substitution and line breaking before revealing the first glyph.
    document.fonts.ready.then(function () {
      if (motion.matches) return;
      headings.forEach(function (heading) { typingObserver.observe(heading); });
    });
  }

  function positionCaret(heading, glyph) {
    var rect = glyph.getBoundingClientRect();
    var box = heading.getBoundingClientRect();
    heading.style.setProperty("--caret-x", rect.right - box.left + "px");
    heading.style.setProperty("--caret-y", rect.top + rect.height / 2 - box.top + "px");
  }

  window.addEventListener("resize", function () {
    document.querySelectorAll("[data-typewriter].is-typed, [data-typewriter].is-typing").forEach(function (heading) {
      var visible = heading.querySelectorAll(".ant-glyph.is-visible");
      positionCaret(heading, visible[visible.length - 1]);
    });
  });

  function startTypewriter(heading, onComplete) {
    var glyphs = heading.querySelectorAll(".ant-glyph");
    var interval = Number(heading.dataset.typeSpeed) || 50;
    var index = 0;
    function typeNext() {
      var glyph = glyphs[index++];
      glyph.classList.add("is-visible");
      positionCaret(heading, glyph);
      if (index === 1) heading.classList.add("is-typing");
      if (index < glyphs.length) {
        heading._typingTimer = setTimeout(typeNext, interval);
      } else {
        heading.classList.replace("is-typing", "is-typed");
        if (onComplete) onComplete();
      }
    }
    heading._typingTimer = setTimeout(typeNext, Number(heading.dataset.typeDelay) || 0);
  }

  motion.addEventListener("change", prepareTyping);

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
    function introSource() {
      var connection = navigator.connection;
      var slow = connection && (connection.saveData || connection.downlink < 2 ||
        ["slow-2g", "2g", "3g"].includes(connection.effectiveType));
      var compact = window.matchMedia("(max-width: 768px)").matches || slow;
      return compact && film.dataset.videoSmall ? film.dataset.videoSmall : film.dataset.videoSrc;
    }
    var status = film.querySelector("[data-film-status]");
    var sound = film.querySelector(".film-sound");
    sound.addEventListener("click", function () {
      var video = film.querySelector("video");
      video.muted = !video.muted;
      sound.setAttribute("aria-pressed", String(video.muted));
    });
    film.querySelector("[data-play]").addEventListener("click", function () {
      if (film.classList.contains("is-playing")) return;
      film.classList.remove("is-unavailable");
      var video = document.createElement("video");
      video.className = "demo-video";
      video.muted = sound.getAttribute("aria-pressed") === "true";
      video.playsInline = true;
      function restoreCover() {
        video.remove();
        film.classList.remove("is-playing");
      }
      video.addEventListener("ended", restoreCover);
      function showError() {
        if (!video.isConnected) return;
        restoreCover();
        film.classList.add("is-unavailable");
        if (status) status.hidden = false;
      }
      video.addEventListener("error", showError);
      video.src = introSource();
      film.appendChild(video);
      film.classList.add("is-playing");
      video.play().catch(showError);
    });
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
