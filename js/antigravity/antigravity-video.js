import { t as gsap } from "./gsap.BHS3Flg1.js";
import { t as ScrollTrigger } from "./ScrollTrigger.el9mRxnR.js";

var prefersReducedMotion = function () {
  var connection = navigator.connection;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(connection && connection.saveData);
};

gsap.registerPlugin(ScrollTrigger);

document.querySelectorAll("[data-youtube-video-section]").forEach(function (section) {
  if (section.dataset.youtubeSectionInitialized === "true") return;
  section.dataset.youtubeSectionInitialized = "true";

  if (!section.querySelector("[data-video-wrapper]") || prefersReducedMotion()) return;

  var mobile = window.innerWidth <= 768;
  gsap.from(section, {
    scrollTrigger: {
      trigger: section,
      start: "top bottom",
      end: mobile ? "top 80%" : "top center",
      scrub: 1
    },
    scale: mobile ? 0.92 : 0.5,
    ease: "power2.out"
  });
});
