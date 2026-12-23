import { SCREENS, NARROW, IDENTITY, screenMatrix, zoomKeyframes, planEnter, roomKey, type Matrix } from "../room.ts";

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
  // While the room covers the window, the shell under it is inert: Tab stops at the two monitors and the resume
  // instead of walking into links nobody can see.
  // The prompt's input sits after #term in the page, so it is named too.
  const shell = document.querySelectorAll<HTMLElement>("#term, #io");
  const cover = (on: boolean) => { shell.forEach((el) => { el.inert = on; }); };

  // ---- entering
  let busy = false;
  let flight: Animation | null = null;
  // The click's entry, waiting for the cut. Kept so a turn to narrow mid-zoom can finish it now
  // rather than enter a second time beside it.
  let pending: { timer: ReturnType<typeof setTimeout>; done: () => void } | null = null;
  // The camera: one keyframed flight whose matrix moves in a straight line (a CSS transition to a
  // slanted matrix curves, and the screen leaves the window on the way). Held at its end until the cut.
  const fly = (from: Matrix, to: Matrix) => {
    flight?.cancel();
    flight = frame.animate(zoomKeyframes(from, to).map((m) => ({ transform: `matrix(${m.join(", ")})` })), { duration: 900, easing: "linear", fill: "forwards" });
    return flight;
  };
  const land = () => { flight?.cancel(); flight = null; frame.style.transform = ""; root.classList.remove("zooming", "wake-main", "wake-side", "wake-out", "wake-hot"); busy = false; };
  const aim = (which: "main" | "side"): Matrix => {
    const r = frame.getBoundingClientRect();
    return screenMatrix(SCREENS[which], { left: r.left, top: r.top, width: r.width }, { width: innerWidth, height: innerHeight });
  };
  const toMonitor = (which: "main" | "side", animate: boolean) => {
    if (!animate) return;
    root.classList.remove("wake-out");
    root.classList.add("zooming");
    root.classList.add(`wake-${which}`);   // its lines go out, it turns the colour of the page behind it
    // a screen the mouse or focus already blanked goes on from blank: its lines do not flash back
    if (document.querySelector(`#room .room-mon[data-mon=${which}]`)?.matches(":hover, :focus-visible")) root.classList.add("wake-hot");
    fly(IDENTITY, aim(which));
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
    const done = () => {
      pending = null;
      remember("lazie:dark", true);
      root.dataset.theme = "dark";
      if (plan.then === "/napping/") { location.assign("/napping/"); return; }
      remember("lazie:entered", true);
      root.classList.remove("room");
      root.classList.add("entered");
      cover(false);
      land();
      opts.onEnter();
    };
    pending = { timer: setTimeout(done, plan.animate ? 820 : 0), done };
  };
  document.querySelectorAll<HTMLButtonElement>("#room .room-mon").forEach((b) => {
    b.addEventListener("click", () => enter(b.dataset.mon === "side" ? "side" : "main"));
  });
  // While the room covers the window, the keyboard is the room's: Enter goes in, Tab reaches the
  // monitors, and nothing types into the shell hidden underneath.
  document.addEventListener("keydown", (e) => {
    if (!up() || roomKey(e) !== "enter") return;
    if (e.target instanceof Element && e.target.closest("#room :is(button, a)")) return;   // its own click
    e.preventDefault();
    e.stopImmediatePropagation();
    enter("main");
  }, true);
  // Back from napping: the browser restores this page as it was left, zoomed into a monitor with
  // `busy` set. Put the room back as it was before the click (land frees it).
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    land();
  });
  // Turned narrow while the room was up (a resize, a rotation): drop to the banner, shell live.
  narrow.addEventListener("change", () => {
    if (!narrow.matches || !up()) return;
    if (pending) { clearTimeout(pending.timer); pending.done(); return; }   // a zoom in flight: finish the click's own way in
    root.classList.remove("room");
    cover(false);
    land();
    opts.onEnter();
  });

  root.classList.add("room-live");   // the gate's deadline: the room is alive, it may stay
  if (up() && !narrow.matches) cover(true);   // the room is up

  // ---- `exit`: back out to the room
  const zoomOut = () => {
    if (narrow.matches) return;
    remember("lazie:entered", false);
    root.classList.remove("entered");
    root.classList.add("room");
    cover(true);
    if (reduced) { land(); return; }
    busy = true;   // no way in until it lands: aim() would measure a box still in flight
    root.classList.add("zooming", "wake-out");               // the screen runs its wake backwards
    fly(aim("main"), IDENTITY).finished.then(land, () => { /* cancelled by a newer flight */ });
  };
  return { zoomOut };
}
