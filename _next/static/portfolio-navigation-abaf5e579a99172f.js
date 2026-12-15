(() => {
  if (window.PortfolioNavigation) return;
  const key = "portfolio:reading-positions";
  const normalize = value => {
    if (!value || value === "/") return "/";
    return value.endsWith("/") ? value : value + "/";
  };
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(key) || "{}"); } catch { saved = {}; }
  if (!saved || typeof saved !== "object") saved = {};
  const navigationType = performance.getEntriesByType("navigation")[0]?.type;
  const currentPath = normalize(location.pathname);
  const state = {
    path: currentPath,
    target: ["back_forward", "reload"].includes(navigationType) ? currentPath : null,
    restoringPath: null,
    restoringReaders: null,
    leaving: false,
    restoring: false,
    cancel: null,
    frame: 0,
  };
  const store = () => {
    if (state.leaving || state.restoring || state.target) return;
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
    const wasRestoring = state.restoring;
    state.cancel?.();
    if (!wasRestoring) store();
    state.leaving = true;
  };
  window.addEventListener("pagehide", store);
  window.addEventListener("popstate", () => {
    begin();
    state.target = normalize(location.pathname);
  }, true);
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
    let url;
    try { url = new URL(anchor.href, location.href); } catch { return; }
    if (url.origin === location.origin && normalize(url.pathname) !== normalize(location.pathname)) {
      begin();
      state.target = null;
    }
  }, true);
  document.addEventListener("scroll", () => {
    if (state.frame || state.leaving || state.restoring || state.target) return;
    state.frame = requestAnimationFrame(() => { state.frame = 0; store(); });
  }, { passive: true, capture: true });
  const restore = (top, readers) => {
    let frame = 0, attempts = 0, stopped = false;
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    state.restoring = true;
    const cancel = () => {
      if (stopped) return;
      stopped = true;
      state.restoring = false;
      if (state.cancel === cancel) state.cancel = null;
      cancelAnimationFrame(frame);
      inputs.forEach(name => window.removeEventListener(name, cancel, true));
    };
    state.cancel = cancel;
    inputs.forEach(name => window.addEventListener(name, cancel, { passive: true, capture: true }));
    const apply = () => {
      if (stopped) return;
      const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      if (max < top && ++attempts < 20) { frame = requestAnimationFrame(apply); return; }
      window.__lenis?.scrollTo(Math.min(top, max), { immediate: true, force: true });
      window.scrollTo({ top: Math.min(top, max), behavior: "instant" });
      Object.entries(readers || {}).forEach(([id, position]) => {
        const reader = document.getElementById(id);
        if (reader && (Number(reader.dataset.zoom) || 100) === (Number(position.zoom) || 100)) {
          reader.scrollTo({ top: position.top, left: position.left, behavior: "instant" });
        }
      });
      cancel();
    };
    apply();
    return cancel;
  };
  window.PortfolioNavigation = {
    begin,
    reader(id) {
      const activePath = normalize(location.pathname);
      if (state.restoringPath === activePath) return state.restoringReaders?.[id];
      return state.target === activePath ? saved[activePath]?.readers?.[id] : null;
    },
    enter(path, fallback = 0) {
      const normalized = normalize(path);
      state.cancel?.();
      const position = state.target === normalized ? saved[normalized] : null;
      state.restoringPath = position ? normalized : null;
      state.restoringReaders = position?.readers || null;
      state.path = normalized;
      state.leaving = false;
      state.target = null;
      if (location.hash) return () => {};
      const cancel = restore(position?.top ?? fallback, position?.readers);
      if (position?.readers) window.dispatchEvent(new CustomEvent("portfolio:restore-reading", { detail: position.readers }));
      return cancel;
    },
  };
})();