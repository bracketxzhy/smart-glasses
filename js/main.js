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

  var announcement = document.querySelector("[data-announcement]");
  var announcementClose = document.querySelector("[data-announcement-close]");
  if (announcement && announcementClose) {
    announcementClose.addEventListener("click", function () {
      announcement.classList.add("is-hidden");
    });
  }

  var particleCanvas = document.querySelector("[data-particles]");
  if (particleCanvas) {
    var context = particleCanvas.getContext("2d");
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var particles = [];
    var pixelRatio = 1;
    var width = 0;
    var height = 0;
    var seed = 1763;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    function resizeParticles() {
      var rect = particleCanvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      particleCanvas.width = Math.round(width * pixelRatio);
      particleCanvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      particles = Array.from({ length: Math.max(70, Math.round(width / 11)) }, function () {
        return {
          x: random() * width,
          y: random() * height,
          size: 0.7 + random() * 2.4,
          alpha: 0.08 + random() * 0.36,
          vx: (random() - 0.5) * 0.055,
          vy: (random() - 0.5) * 0.045,
        };
      });
    }
    function drawParticles(move) {
      context.clearRect(0, 0, width, height);
      particles.forEach(function (particle) {
        particle.x += move ? particle.vx : 0;
        particle.y += move ? particle.vy : 0;
        if (particle.x < -4) particle.x = width + 4;
        if (particle.x > width + 4) particle.x = -4;
        if (particle.y < -4) particle.y = height + 4;
        if (particle.y > height + 4) particle.y = -4;
        context.fillStyle = "rgba(18, 19, 23, " + particle.alpha + ")";
        context.fillRect(particle.x, particle.y, particle.size, particle.size * 1.8);
      });
    }
    function animateParticles() {
      drawParticles(true);
      if (!reducedMotion) window.requestAnimationFrame(animateParticles);
    }
    resizeParticles();
    drawParticles(false);
    if (!reducedMotion) window.requestAnimationFrame(animateParticles);
    window.addEventListener("resize", function () {
      resizeParticles();
      drawParticles(false);
    }, { passive: true });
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
})();
