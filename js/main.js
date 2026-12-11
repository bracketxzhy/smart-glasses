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

    document.querySelectorAll("[data-cursor-label-en][data-cursor-label-zh]").forEach(function (element) {
      element.setAttribute("data-cursor-label", element.getAttribute("data-cursor-label-" + language));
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
    var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    var reducedMotion = motionPreference.matches;
    var particles = [];
    var pointer = { x: 0, y: 0, active: false };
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
        var drawX = particle.x;
        var drawY = particle.y;
        if (pointer.active && !reducedMotion) {
          var dx = particle.x - pointer.x;
          var dy = particle.y - pointer.y;
          var distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < 180 && distance > 0.01) {
            var force = (1 - distance / 180) * 17;
            drawX += (dx / distance) * force;
            drawY += (dy / distance) * force;
          }
        }
        context.fillStyle = "rgba(18, 19, 23, " + particle.alpha + ")";
        context.fillRect(drawX, drawY, particle.size, particle.size * 1.8);
      });
      if (pointer.active && !reducedMotion) {
        context.beginPath();
        context.arc(pointer.x, pointer.y, 42, 0, Math.PI * 2);
        context.strokeStyle = "rgba(18, 19, 23, 0.055)";
        context.lineWidth = 1;
        context.stroke();
      }
    }
    function animateParticles() {
      drawParticles(true);
      if (!reducedMotion && !document.hidden) window.requestAnimationFrame(animateParticles);
    }
    function resumeParticles() {
      if (!reducedMotion && !document.hidden) {
        window.cancelAnimationFrame(particleFrame);
        particleFrame = window.requestAnimationFrame(animateParticles);
      }
    }
    var particleFrame = 0;
    resizeParticles();
    drawParticles(false);
    if (!reducedMotion) particleFrame = window.requestAnimationFrame(animateParticles);
    window.addEventListener("resize", function () {
      resizeParticles();
      drawParticles(false);
    }, { passive: true });
    particleCanvas.parentElement.addEventListener("pointermove", function (event) {
      if (!finePointer.matches) return;
      var rect = particleCanvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
    }, { passive: true });
    particleCanvas.parentElement.addEventListener("pointerleave", function () {
      pointer.active = false;
      drawParticles(false);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        pointer.active = false;
        window.cancelAnimationFrame(particleFrame);
      } else {
        resumeParticles();
      }
    });
    motionPreference.addEventListener("change", function (event) {
      reducedMotion = event.matches;
      if (reducedMotion) {
        window.cancelAnimationFrame(particleFrame);
        drawParticles(false);
      } else {
        resumeParticles();
      }
    });
  }

  var cursorOverlay = document.querySelector("[data-cursor-overlay]");
  var cursorPill = document.querySelector("[data-cursor-pill]");
  var cursorSymbol = document.querySelector("[data-cursor-symbol]");
  var cursorLabel = cursorPill ? cursorPill.querySelector("[data-cursor-label]") : null;
  var fineCursor = window.matchMedia("(hover: hover) and (pointer: fine)");
  var reducedCursor = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (cursorOverlay && cursorPill && cursorSymbol && cursorLabel) {
    var cursorX = 0;
    var cursorY = 0;
    var cursorTargetX = 0;
    var cursorTargetY = 0;
    var cursorVisible = false;
    var cursorActive = false;
    var cursorFrame = 0;

    function setCursorTarget(target) {
      var label = target.getAttribute("data-cursor-label");
      if (label) cursorLabel.textContent = label;
      cursorSymbol.textContent = target.getAttribute("data-cursor-symbol") || "↗";
      cursorPill.classList.add("is-expanded");
    }

    function clearCursorTarget() {
      cursorPill.classList.remove("is-expanded");
    }

    function renderCursor() {
      cursorX += (cursorTargetX - cursorX) * 0.16;
      cursorY += (cursorTargetY - cursorY) * 0.16;
      cursorPill.style.transform = "translate3d(" + cursorX + "px, " + cursorY + "px, 0) translate(-50%, -50%)";
      if (cursorActive && (Math.abs(cursorTargetX - cursorX) > 0.1 || Math.abs(cursorTargetY - cursorY) > 0.1)) {
        cursorFrame = window.requestAnimationFrame(renderCursor);
      } else {
        cursorFrame = 0;
      }
    }

    function queueCursor() {
      if (!cursorFrame) cursorFrame = window.requestAnimationFrame(renderCursor);
    }

    function enableCursor() {
      if (!fineCursor.matches || reducedCursor.matches) return;
      cursorActive = true;
      body.classList.add("has-custom-cursor");
    }

    function disableCursor() {
      cursorActive = false;
      cursorVisible = false;
      body.classList.remove("has-custom-cursor");
      cursorPill.classList.remove("is-visible");
      cursorPill.classList.remove("is-expanded");
      if (cursorFrame) window.cancelAnimationFrame(cursorFrame);
      cursorFrame = 0;
    }

    document.addEventListener("pointermove", function (event) {
      if (!fineCursor.matches || reducedCursor.matches) return;
      enableCursor();
      cursorTargetX = event.clientX;
      cursorTargetY = event.clientY;
      if (!cursorVisible) {
        cursorX = cursorTargetX;
        cursorY = cursorTargetY;
        cursorPill.style.transform = "translate3d(" + cursorX + "px, " + cursorY + "px, 0) translate(-50%, -50%)";
        cursorVisible = true;
        cursorPill.classList.add("is-visible");
      }
      var target = event.target.closest("[data-cursor-label]");
      if (target) setCursorTarget(target);
      else clearCursorTarget();
      queueCursor();
    }, { passive: true });

    document.addEventListener("pointerout", function (event) {
      if (!event.relatedTarget) {
        disableCursor();
      } else if (!event.target.closest("[data-cursor-label]")) {
        clearCursorTarget();
      }
    });

    fineCursor.addEventListener("change", function () {
      if (!fineCursor.matches) disableCursor();
    });
    reducedCursor.addEventListener("change", function () {
      if (reducedCursor.matches) disableCursor();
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
})();
