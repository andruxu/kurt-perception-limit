// perception-limit.js
Hooks.once("ready", () => {
  // === Perception Limit v13 — invisibili esclusi + gestione dinamica nomi/barre ===
  // Chat: p on | p off | p <rangeFt>

  if (!game.perceptionLimit) game.perceptionLimit = {};
  const state = game.perceptionLimit;
  if (typeof state.enabled !== "boolean") state.enabled = false;
  if (typeof state.range !== "number") state.range = 200;

  function getViewer() {
    if (canvas.tokens.controlled.length) return canvas.tokens.controlled[0];
    const c = game.user?.character?.getActiveTokens?.()[0];
    if (c) return c;
    return canvas.tokens.placeables.find(t => t.isOwner) ?? null;
  }

  function setHiddenLocal(t, hide) {
    // sprite principale
    t.visible = !hide;
    t.alpha = hide ? 0 : 1;
    if (t.mesh)  { t.mesh.visible  = !hide; t.mesh.alpha  = hide ? 0 : 1; }
    if (t.icon)  { t.icon.visible  = !hide; t.icon.alpha  = hide ? 0 : 1; }
    if (t.effects) t.effects.visible = !hide;
    t.interactiveChildren = !hide;

    // nomi/barre mai visibili in modalità ON
    if (state.enabled) {
      if (t.nameplate) t.nameplate.visible = false;
      if (t.bars) t.bars.visible = false;
    }
  }

  function refresh() {
    if (!state.enabled) return;
    const viewer = getViewer();
    if (!viewer) return;

    for (const t of canvas.tokens.placeables) {
      if (t === viewer) { setHiddenLocal(t, false); continue; }
      if (t.document.hidden) { setHiddenLocal(t, true); continue; }

      const dist   = canvas.grid.measureDistance(viewer.center, t.center);
      const hasLOS = canvas.effects.visibility.testVisibility(t.center, { object: viewer });
      const hide   = (dist > state.range) || !hasLOS;
      setHiddenLocal(t, hide);
    }
  }

  function showAll() {
    for (const t of canvas.tokens.placeables) {
      t.visible = true;
      t.alpha = 1;
      if (t.mesh)  { t.mesh.visible = true; t.mesh.alpha = 1; }
      if (t.icon)  { t.icon.visible = true; t.icon.alpha = 1; }
      if (t.effects) t.effects.visible = true;
      t.interactiveChildren = true;
      if (typeof t.refresh === "function") t.refresh();
    }
  }

  // rimuove vecchi hook
  if (state._chatHook)   Hooks.off("chatMessage",  state._chatHook);
  if (state._updateHook) Hooks.off("updateToken",  state._updateHook);
  if (state._controlHook)Hooks.off("controlToken", state._controlHook);
  if (state._canvasHook) Hooks.off("canvasReady",  state._canvasHook);
  if (state._sightHook)  Hooks.off("sightRefresh", state._sightHook);
  if (state._renderHook) Hooks.off("renderToken",  state._renderHook);

  // chat commands
  state._chatHook = Hooks.on("chatMessage", (log, message) => {
    const m = (message || "").trim().toLowerCase();
    if (!m.startsWith("p")) return true;
    const parts = m.split(/\s+/);

    if (parts[1] === "on") {
      state.enabled = true;

      // hook che impedisce nomi/barre su ogni re-render
      state._renderHook = Hooks.on("renderToken", (token) => {
        if (state.enabled) {
          if (token.nameplate) token.nameplate.visible = false;
          if (token.bars) token.bars.visible = false;
        }
      });

      ui.notifications.info(`🔆 Perception ON (${state.range} ft)`);
      refresh();
      return false;
    }

    if (parts[1] === "off") {
      state.enabled = false;

      // rimuovi hook e mostra tutto
      if (state._renderHook) Hooks.off("renderToken", state._renderHook);
      state._renderHook = null;

      ui.notifications.warn("🌑 Perception OFF");
      showAll();
      return false;
    }

    const n = Number(parts[1]);
    if (!isNaN(n) && n > 0) {
      state.range = n;
      ui.notifications.info(`📏 Range impostato a ${n} ft`);
      if (state.enabled) refresh();
      return false;
    }

    ui.notifications.info("Usa: p on | p off | p <rangeFt>");
    return false;
  });

  // aggiornamento in tempo reale
  state._updateHook  = Hooks.on("updateToken",  refresh);
  state._controlHook = Hooks.on("controlToken", (t,c)=>{ if(c) refresh(); });
  state._canvasHook  = Hooks.on("canvasReady",  refresh);
  state._sightHook   = Hooks.on("sightRefresh", refresh);

  ui.notifications.info("👁️ Kurt Perception Limit v13 caricato. Usa: p on / p off / p <rangeFt>");
});
