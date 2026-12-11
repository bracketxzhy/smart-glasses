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
