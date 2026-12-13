import { t as gsap } from "./gsap.BHS3Flg1.js";

const hasFinePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const pageHeaders = () => Array.from(document.querySelectorAll("[data-header]"));

function initializeCursors() {
  if (!hasFinePointer()) return;

  const isOverHeader = (x, y) => {
    return pageHeaders().some((header) => {
      const rect = header.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    });
  };

  document.querySelectorAll("[data-custom-cursor-wrapper]").forEach((wrapper) => {
    const host = wrapper.parentElement;
    if (!host || host._cursorInitialized) return;
    host._cursorInitialized = true;

    const cursor = wrapper.querySelector("[data-cursor]");
    if (!cursor) return;

    const floating = wrapper.hasAttribute("data-cursor-floating");
    gsap.set(cursor, { xPercent: -50, yPercent: -50, scale: 0, opacity: 0 });

    if (floating) {
      document.body.appendChild(wrapper);
      const hostId = `cursor-host-${Math.random().toString(36).slice(2)}`;
      host.dataset.cursorHostId = hostId;
      wrapper.dataset.cursorHostId = hostId;
    }

    const hostElement = () => document.querySelector(`[data-cursor-host-id="${wrapper.dataset.cursorHostId}"]`) || host;

    const moveX = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power2.out" });
    const moveY = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power2.out" });
    let pointerX = 0;
    let pointerY = 0;
    let active = false;
    let suppressUntilLeave = false;

    const inside = (x, y) => {
      const rect = hostElement().getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    };

    const show = (event) => {
      if (host.matches(".is-playing, .is-unavailable")) return;
      if (!hasFinePointer() || active || isOverHeader(event.clientX, event.clientY)) return;
      active = true;
      host.style.cursor = "none";
      pointerX = event.clientX;
      pointerY = event.clientY;
      position(true);
      gsap.to(cursor, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.7)", onComplete: () => cursor.style.zIndex = "1001" });
    };

    const hide = (immediate = false) => {
      if (!active) return;
      active = false;
      host.style.cursor = "";
      gsap.killTweensOf(cursor);
      if (immediate) gsap.set(cursor, { scale: 0, opacity: 0 });
      else gsap.to(cursor, { scale: 0, opacity: 0, duration: 0.2, ease: "power2.in" });
    };

    const position = (immediate = false) => {
      const rect = hostElement().getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        hide();
        return;
      }
      if (isOverHeader(pointerX, pointerY)) {
        hide(true);
        return;
      }
      if (pointerX < rect.left - 50 || pointerX > rect.right + 50 || pointerY < rect.top - 50 || pointerY > rect.bottom + 50) {
        hide();
        return;
      }

      const scaleX = rect.width > 0 ? host.offsetWidth / rect.width : 1;
      const scaleY = rect.height > 0 ? host.offsetHeight / rect.height : 1;
      const x = floating ? pointerX : (pointerX - rect.left) * scaleX;
      const y = floating ? pointerY : (pointerY - rect.top) * scaleY;
      if (immediate) gsap.set(cursor, { x, y });
      else {
        moveX(x);
        moveY(y);
      }
    };

    const track = (event) => {
      if (!hasFinePointer()) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (isOverHeader(pointerX, pointerY)) {
        hide(true);
        suppressUntilLeave = true;
        return;
      }
      if (!active && !suppressUntilLeave && inside(pointerX, pointerY)) show(event);
      else if (active) position();
    };

    const resetSuppression = (event) => {
      if (!isOverHeader(event.clientX, event.clientY)) suppressUntilLeave = false;
    };

    host.addEventListener("mousemove", track);
    if (host.hasAttribute("data-film")) {
      host.addEventListener("click", () => hide(true), { once: true });
    }
    host.addEventListener("mouseenter", show);
    host.addEventListener("mouseleave", hide);
    document.addEventListener("mousemove", resetSuppression, { passive: true });
    window.addEventListener("scroll", () => {
      if (active) position();
    }, { passive: true });
    window.addEventListener("mousemove", track, { passive: true });
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initializeCursors);
else initializeCursors();
