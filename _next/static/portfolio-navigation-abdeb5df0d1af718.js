(() => {
  if (window.PortfolioNavigation) return;
  const key = "portfolio:reading-positions";
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(key) || "{}"); } catch { saved = {}; }
  if (!saved || typeof saved !== "object") saved = {};
  const navigationType = performance.getEntriesByType("navigation")[0]?.type;
  const state = {
    path: location.pathname,
    target: ["back_forward", "reload"].includes(navigationType) ? location.pathname : null,
    restoringPath: null,
    restoringReaders: null,
    leaving: false,
    frame: 0,
  };
  const store = () => {
    if (state.leaving) return;
    const readers = {};
    document.querySelectorAll(".portfolio-paper-viewport[id]").forEach(reader => {
      readers[reader.id] = {
        top: reader.scrollTop, left: reader.scrollLeft,
        zoom: Number(reader.dataset.zoom) || 100,
      };
    });
    saved[state.path] = { top: scrollY, readers };
    const paths = Object.keys(saved);
    if (paths.length > 60) delete saved[paths[0]];
    try { sessionStorage.setItem(key, JSON.stringify(saved)); } catch {}
  };
  const begin = () => {
    store();
    state.leaving = true;
  };
  window.addEventListener("pagehide", store);
  window.addEventListener("popstate", () => {
    begin();
    state.target = location.pathname;
  }, true);
  document.addEventListener("click", event => {
    const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!anchor || anchor.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin === location.origin && url.pathname !== location.pathname) {
      begin();
      state.target = null;
    }
  }, true);
  document.addEventListener("scroll", () => {
    if (state.frame || state.leaving) return;
    state.frame = requestAnimationFrame(() => { state.frame = 0; store(); });
  }, { passive: true, capture: true });
  const restore = (top, readers) => {
    let frame = 0, attempts = 0, stopped = false;
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    const cancel = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      inputs.forEach(name => window.removeEventListener(name, cancel, true));
    };
    inputs.forEach(name => window.addEventListener(name, cancel, { passive: true, capture: true }));
    const apply = () => {
      if (stopped) return;
      const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      if (max < top && ++attempts < 20) { frame = requestAnimationFrame(apply); return; }
      window.__lenis?.scrollTo(Math.min(top, max), { immediate: true, force: true });
      window.scrollTo({ top: Math.min(top, max), behavior: "instant" });
      Object.entries(readers || {}).forEach(([id, position]) => {
        const reader = document.getElementById(id);
        if (reader) reader.scrollTo({ top: position.top, left: position.left, behavior: "instant" });
      });
      cancel();
    };
    apply();
    return cancel;
  };
  window.PortfolioNavigation = {
    begin,
    reader(id) {
      if (state.restoringPath === location.pathname) return state.restoringReaders?.[id];
      return state.target === location.pathname ? saved[location.pathname]?.readers?.[id] : null;
    },
    enter(path, fallback = 0) {
      const position = state.target === path ? saved[path] : null;
      state.restoringPath = position ? path : null;
      state.restoringReaders = position?.readers || null;
      state.path = path;
      state.leaving = false;
      state.target = null;
      if (location.hash) return () => {};
      const cancel = restore(position?.top ?? fallback, position?.readers);
      if (position?.readers) window.dispatchEvent(new CustomEvent("portfolio:restore-reading", { detail: position.readers }));
      return cancel;
    },
  };
})();
