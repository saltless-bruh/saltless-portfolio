import { SCREENS, NARROW, screenMatrix, planEnter, roomKey } from "../room.ts";

/**
 * The room on `/` (docs/superpowers/specs/2026-12-22-room-iso-design.md). The scene and its loop are
 * CSS alone (a still image under one stepped sheet); this owns only the way in: a click on the main
 * monitor, or Enter, zooms into it and hands the page to the shell; the vertical monitor zooms
 * into napping. `html.room` (set by ROOM_GATE before first paint) means the room covers the
 * window; without it the room is a banner above a live shell and nothing zooms.
 */
export function bootRoom(opts: { onEnter: () => void }): { zoomOut: () => void } | null {
  const root = document.documentElement;
  const frame = document.querySelector<HTMLElement>("#room .room-frame");
  if (!frame) return null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = matchMedia(NARROW);
  const up = () => root.classList.contains("room");

  // ---- entering
  let busy = false;
  const toMonitor = (which: "main" | "side", animate: boolean) => {
    const r = frame.getBoundingClientRect();
    const m = screenMatrix(SCREENS[which], { left: r.left, top: r.top, width: r.width }, { width: innerWidth, height: innerHeight });
    root.classList.toggle("zooming", animate);
    frame.style.transform = `matrix(${m.join(", ")})`;
  };
  const remember = (key: string, on: boolean) => { try { if (on) sessionStorage.setItem(key, "1"); else sessionStorage.removeItem(key); } catch { /* the room shows again next time */ } };
  const enter = (which: "main" | "side") => {
    const plan = planEnter(which, reduced);
    if (!up()) {
      // The banner: no camera, just the way in.
      if (plan.then === "/napping/") location.assign("/napping/");
      else { const io = document.querySelector<HTMLInputElement>("#io"); io?.focus({ preventScroll: true }); document.querySelector("#prompt")?.scrollIntoView({ block: "center" }); }
      return;
    }
    if (busy) return;
    busy = true;
    toMonitor(which, plan.animate);
    setTimeout(() => {
      remember("lazie:dark", true);
      root.dataset.theme = "dark";
      if (plan.then === "/napping/") { location.assign("/napping/"); return; }
      remember("lazie:entered", true);
      root.classList.remove("room", "zooming");
      root.classList.add("entered");
      frame.style.transform = "";
      busy = false;
      opts.onEnter();
    }, plan.animate ? 820 : 0);
  };
  document.querySelectorAll<HTMLButtonElement>("#room .room-mon").forEach((b) => {
    b.addEventListener("click", () => enter(b.dataset.mon === "side" ? "side" : "main"));
  });
  // While the room covers the window, the keyboard is the room's: Enter goes in, Tab reaches the
  // monitors, and nothing types into the shell hidden underneath.
  document.addEventListener("keydown", (e) => {
    if (!up() || roomKey(e) !== "enter") return;
    if (e.target instanceof HTMLButtonElement && e.target.closest("#room")) return;   // the button's own click
    e.preventDefault();
    e.stopImmediatePropagation();
    enter("main");
  }, true);
  // Back from napping: the browser restores this page as it was left, zoomed into a monitor with
  // `busy` set. Put the room back as it was before the click.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    busy = false;
    root.classList.remove("zooming");
    frame.style.transform = "";
  });
  // Turned narrow while the room was up (a resize, a rotation): drop to the banner, shell live.
  narrow.addEventListener("change", () => {
    if (!narrow.matches || !up()) return;
    root.classList.remove("room", "zooming");
    frame.style.transform = "";
    opts.onEnter();
  });

  root.classList.add("room-live");   // the gate's deadline: the room is alive, it may stay

  // ---- `exit`: back out to the room
  const zoomOut = () => {
    if (narrow.matches) return;
    remember("lazie:entered", false);
    root.classList.remove("entered");
    root.classList.add("room");
    if (reduced) { frame.style.transform = ""; return; }
    toMonitor("main", false);
    void frame.offsetWidth;            // the zoomed-in state is painted first, then animated away
    root.classList.add("zooming");
    frame.style.transform = "";
    setTimeout(() => root.classList.remove("zooming"), 950);
  };
  return { zoomOut };
}
