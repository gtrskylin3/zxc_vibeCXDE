// Keep simultaneous gestures independent, even when fingers cross the screen.
export function createTouchControls(actions) {
  const panel = document.getElementById("touchControls");
  const stick = document.getElementById("stick");
  const aim = document.getElementById("touchAim");
  const pointers = new Map();
  const state = { x: 0, z: 0, firing: false, tap: false, reset, sync };
  function sync(aiming, melee) {
    aim.setAttribute("aria-pressed", String(aiming));
    aim.disabled = melee;
    document.getElementById("touchReload").disabled = melee;
  }
  function release(id) {
    const finger = pointers.get(id);
    if (!finger) return;
    pointers.delete(id);
    finger.button?.classList.remove("pressed");
    if (finger.action === "move") {
      state.x = state.z = 0;
      stick.style.cssText = "";
      stick.firstElementChild.style.transform = "";
    }
    if (finger.action === "fire") state.firing = false;
  }
  function reset() {
    for (const id of pointers.keys()) release(id);
    state.tap = false;
  }
  panel.onpointerdown = (event) => {
    event.preventDefault();
    const { pointerId, clientX: x, clientY: y } = event;
    const button = event.target.closest("button");
    const action =
      button?.dataset.action ?? (x < innerWidth * 0.46 ? "move" : "look");
    if (
      button?.disabled ||
      [...pointers.values()].some((p) => p.action === action)
    )
      return;
    panel.setPointerCapture(pointerId);
    const finger = { action, x, y, button };
    pointers.set(pointerId, finger);
    button?.classList.add("pressed");
    if (action === "move") {
      finger.radius = stick.offsetWidth * 0.38;
      stick.style.left = x + "px";
      stick.style.top = y + "px";
      stick.style.bottom = "auto";
      stick.style.transform = "translate(-50%, -50%)";
    } else if (action === "fire") {
      state.firing = true;
      state.tap = true;
    } else if (action !== "look" && action !== "pause") actions[action]();
  };
  panel.onpointermove = (event) => {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    const dx = event.clientX - p.x,
      dy = event.clientY - p.y;
    if (p.action === "move") {
      const scale = Math.max(p.radius, Math.hypot(dx, dy));
      state.x = dx / scale;
      state.z = dy / scale;
      stick.firstElementChild.style.transform =
        "translate(" + state.x * p.radius + "px," + state.z * p.radius + "px)";
    } else if (p.action === "look" || p.action === "fire") {
      actions.look(dx, dy);
      p.x = event.clientX;
      p.y = event.clientY;
    }
  };
  panel.onpointerup = (e) => {
    const pause = pointers.get(e.pointerId)?.action === "pause";
    release(e.pointerId);
    if (pause) actions.pause();
  };
  panel.onpointercancel = panel.onlostpointercapture = (e) =>
    release(e.pointerId);
  return state;
}
