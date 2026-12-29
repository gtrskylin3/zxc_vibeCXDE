export function setupFullscreen(resize) {
  const button = document.getElementById("fullscreen");
  const hint = document.getElementById("screenHint");
  const root = document.documentElement;
  const active = () =>
    document.fullscreenElement || document.webkitFullscreenElement;
  let timeout;

  function sync() {
    button.setAttribute("aria-pressed", String(Boolean(active())));
    button.setAttribute(
      "aria-label",
      active() ? "Выйти из полного экрана" : "На весь экран",
    );
    hint.hidden = true;
    requestAnimationFrame(resize);
  }

  function unavailable() {
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    hint.textContent = apple
      ? "Откройте игру в Safari → Поделиться → На экран Домой. Запустите с иконки."
      : "Полный экран недоступен. Откройте игру в отдельной вкладке браузера.";
    hint.hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => (hint.hidden = true), 5500);
  }

  button.onclick = async () => {
    try {
      if (active()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        await exit.call(document);
      } else if (
        root.requestFullscreen &&
        document.fullscreenEnabled !== false
      ) {
        await root.requestFullscreen({ navigationUI: "hide" });
      } else if (
        !root.requestFullscreen &&
        root.webkitRequestFullscreen &&
        document.webkitFullscreenEnabled !== false
      ) {
        root.webkitRequestFullscreen();
      } else {
        unavailable();
      }
    } catch {
      unavailable();
    }
  };
  for (const prefix of ["", "webkit"]) {
    document.addEventListener(prefix + "fullscreenchange", sync);
    document.addEventListener(prefix + "fullscreenerror", unavailable);
  }
  if (
    navigator.standalone ||
    matchMedia("(display-mode: standalone)").matches
  ) {
    button.hidden = true;
  }
}
