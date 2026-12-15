const DEFAULTS = {
  appearance: "system",
  showLikes: true,
  showX: true,
  showThreads: true,
  autoplay: true,
  reduceMotion: false,
}

let storageKey = "pinfield.settings.v1"

const colorQuery = window.matchMedia("(prefers-color-scheme: dark)")
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)")

export function configureSettings(key) {
  if (key) storageKey = key
}

export function readSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "null")
    if (!stored || typeof stored !== "object") return { ...DEFAULTS }
    const appearance = stored.appearance === "light" || stored.appearance === "dark" ? stored.appearance : "system"
    return {
      appearance,
      showLikes: stored.showLikes !== false,
      showX: stored.showX !== false,
      showThreads: stored.showThreads !== false,
      autoplay: stored.autoplay !== false,
      reduceMotion: stored.reduceMotion === true,
    }
  } catch {
    return { ...DEFAULTS }
  }
}

function writeSettings(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next))
  } catch {
    /* the board still follows the choice for this visit */
  }
}

export function motionReduced() {
  return readSettings().reduceMotion || motionQuery.matches
}

export function applyAppearance() {
  const mode = readSettings().appearance
  const dark = mode === "dark" || (mode === "system" && colorQuery.matches)
  document.documentElement.dataset.theme = dark ? "dark" : "light"
  const themeColor = document.querySelector('meta[name="theme-color"]')
  if (themeColor) themeColor.setAttribute("content", dark ? "#0e0e0e" : "#ffffff")
}

export function syncMotionClass() {
  document.documentElement.classList.toggle("is-quiet", motionReduced())
}

export function visibleItem(item, settings = readSettings()) {
  if (item.source === "like") return settings.showLikes && settings.showX
  if (item.source === "threads") return settings.showThreads
  if (item.source === "x") return settings.showX
  return true
}

export function mountSettings({ labels, onChange, onReset }) {
  const button = document.querySelector("#settings")
  if (!button) return
  const text = {
    title: "Settings",
    appearance: "Appearance",
    light: "Light",
    dark: "Dark",
    system: "System",
    showLikes: "Show likes",
    sources: "Sources",
    sourceX: "X",
    sourceThreads: "Threads",
    autoplay: "Autoplay videos and GIFs",
    reduceMotion: "Reduce animations",
    resetLayout: "Reset layout",
    resetConfirm: "Clear saved positions and sizes?",
    resetYes: "Reset",
    resetNo: "Cancel",
    ...labels,
  }

  const panel = document.createElement("div")
  panel.className = "settings"
  panel.hidden = true
  panel.setAttribute("role", "dialog")
  panel.setAttribute("aria-modal", "true")
  panel.setAttribute("aria-labelledby", "settings-title")

  const title = document.createElement("h2")
  title.id = "settings-title"
  title.textContent = text.title

  const appearance = document.createElement("fieldset")
  const appearanceLegend = document.createElement("legend")
  appearanceLegend.textContent = text.appearance
  const segment = document.createElement("div")
  segment.className = "segment"
  segment.setAttribute("role", "radiogroup")
  segment.setAttribute("aria-label", text.appearance)
  appearance.append(appearanceLegend, segment)

  const choices = [
    ["light", text.light],
    ["dark", text.dark],
    ["system", text.system],
  ]
  const choiceButtons = choices.map(([value, label]) => {
    const choice = document.createElement("button")
    choice.type = "button"
    choice.dataset.value = value
    choice.textContent = label
    choice.setAttribute("role", "radio")
    segment.appendChild(choice)
    return choice
  })

  const likes = checkRow(text.showLikes)
  const sources = document.createElement("fieldset")
  const sourcesLegend = document.createElement("legend")
  sourcesLegend.textContent = text.sources
  const sourceRow = document.createElement("div")
  sourceRow.className = "source-row"
  const sourceX = checkRow(text.sourceX)
  const sourceThreads = checkRow(text.sourceThreads)
  sourceRow.append(sourceX.label, sourceThreads.label)
  sources.append(sourcesLegend, sourceRow)

  const autoplay = checkRow(text.autoplay)
  const reduce = checkRow(text.reduceMotion)

  const reset = document.createElement("button")
  reset.type = "button"
  reset.className = "settings-reset"
  reset.textContent = text.resetLayout

  const confirm = document.createElement("p")
  confirm.className = "settings-confirm"
  confirm.hidden = true
  const confirmText = document.createElement("span")
  confirmText.textContent = text.resetConfirm
  const confirmYes = document.createElement("button")
  confirmYes.type = "button"
  confirmYes.textContent = text.resetYes
  const confirmNo = document.createElement("button")
  confirmNo.type = "button"
  confirmNo.textContent = text.resetNo
  confirm.append(confirmText, confirmYes, confirmNo)

  panel.append(title, appearance, likes.label, sources, autoplay.label, reduce.label, reset, confirm)
  document.body.appendChild(panel)

  function paint() {
    const settings = readSettings()
    for (const choice of choiceButtons) {
      const on = choice.dataset.value === settings.appearance
      choice.setAttribute("aria-checked", on ? "true" : "false")
      choice.classList.toggle("is-selected", on)
    }
    likes.input.checked = settings.showLikes
    sourceX.input.checked = settings.showX
    sourceThreads.input.checked = settings.showThreads
    autoplay.input.checked = settings.autoplay
    reduce.input.checked = settings.reduceMotion
  }

  function commit(partial) {
    const next = { ...readSettings(), ...partial }
    writeSettings(next)
    applyAppearance()
    syncMotionClass()
    paint()
    onChange(next)
  }

  function open() {
    confirm.hidden = true
    panel.hidden = false
    button.setAttribute("aria-expanded", "true")
    paint()
    title.focus()
  }

  function close() {
    panel.hidden = true
    confirm.hidden = true
    button.setAttribute("aria-expanded", "false")
  }

  button.setAttribute("aria-expanded", "false")
  button.setAttribute("aria-controls", "settings-title")
  title.tabIndex = -1
  button.addEventListener("click", () => {
    if (panel.hidden) open()
    else close()
  })

  document.addEventListener("pointerdown", (event) => {
    if (panel.hidden) return
    const target = event.target
    if (!(target instanceof Node)) return
    if (panel.contains(target) || button.contains(target)) return
    close()
  })

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return
    event.stopPropagation()
    close()
  })

  for (const choice of choiceButtons) {
    choice.addEventListener("click", () => commit({ appearance: choice.dataset.value }))
  }
  likes.input.addEventListener("change", () => commit({ showLikes: likes.input.checked }))
  sourceX.input.addEventListener("change", () => commit({ showX: sourceX.input.checked }))
  sourceThreads.input.addEventListener("change", () => commit({ showThreads: sourceThreads.input.checked }))
  autoplay.input.addEventListener("change", () => commit({ autoplay: autoplay.input.checked }))
  reduce.input.addEventListener("change", () => commit({ reduceMotion: reduce.input.checked }))
  reset.addEventListener("click", () => {
    confirm.hidden = false
  })
  confirmNo.addEventListener("click", () => {
    confirm.hidden = true
  })
  confirmYes.addEventListener("click", () => {
    confirm.hidden = true
    close()
    onReset()
  })

  colorQuery.addEventListener("change", () => {
    applyAppearance()
    onChange(readSettings())
  })
  motionQuery.addEventListener("change", () => {
    syncMotionClass()
    onChange(readSettings())
  })
  paint()
}

function checkRow(caption) {
  const label = document.createElement("label")
  label.className = "check"
  const input = document.createElement("input")
  input.type = "checkbox"
  const span = document.createElement("span")
  span.textContent = caption
  label.append(input, span)
  return { label, input }
}
