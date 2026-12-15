function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null
}

function fullscreenSupported() {
  const root = document.documentElement
  const enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled
  return Boolean(enabled && (root.requestFullscreen || root.webkitRequestFullscreen))
}

function enterFullscreen() {
  const root = document.documentElement
  if (root.requestFullscreen) return root.requestFullscreen()
  if (root.webkitRequestFullscreen) return root.webkitRequestFullscreen()
  return Promise.resolve()
}

function leaveFullscreen() {
  if (document.exitFullscreen) return document.exitFullscreen()
  if (document.webkitExitFullscreen) return document.webkitExitFullscreen()
  return Promise.resolve()
}

export function mountFullscreen(labels = {}) {
  const button = document.querySelector("#fullscreen")
  if (!button) return
  if (!fullscreenSupported()) {
    button.remove()
    return
  }
  const enter = labels.enter || "Full screen"
  const exit = labels.exit || "Exit full screen"

  function sync() {
    const on = Boolean(fullscreenElement())
    button.classList.toggle("is-on", on)
    button.setAttribute("aria-label", on ? exit : enter)
    button.dataset.tip = on ? exit : enter
    button.setAttribute("aria-pressed", on ? "true" : "false")
  }

  button.addEventListener("click", () => {
    const going = fullscreenElement() ? leaveFullscreen() : enterFullscreen()
    if (going && typeof going.catch === "function") going.catch(() => {})
  })
  document.addEventListener("fullscreenchange", sync)
  document.addEventListener("webkitfullscreenchange", sync)
  sync()
}
