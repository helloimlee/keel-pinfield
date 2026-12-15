import { clearStoredLayout, mountBoard } from "./board.js"
import { mountFullscreen } from "./fullscreen.js"
import { paintMark } from "./mark.js"
import { normalizeItem } from "./normalize.js"
import { mountIntake } from "./keel-intake.js"
import { toCanvasRecord } from "./keel-data.js"
import { applyAppearance, configureSettings, mountSettings, readSettings, syncMotionClass, visibleItem } from "./settings.js"
import { classifyItem } from "./themes.js"

configureSettings("keel.pinfield.settings.v1")
applyAppearance()
syncMotionClass()
paintMark(document.querySelector(".mark-anim"))
paintMark(document.querySelector(".mark-still"))

const viewport = document.querySelector("#viewport")
const updatedEl = document.querySelector("#issue-updated")
const statusEl = document.querySelector("#status")
const statusTitle = document.querySelector("#status-title")
const statusLive = document.querySelector("#status-live")
const statusAction = document.querySelector("#status-action")

const FALLBACK_LABELS = {
  title: "Settings",
  appearance: "Appearance",
  light: "Light",
  dark: "Dark",
  system: "System",
  showLikes: "Show likes",
  sources: "Sources",
  sourceInstagram: "Instagram Reels",
  sourceThreads: "Threads",
  reduceMotion: "Reduce animations",
  resetLayout: "Reset layout",
  resetConfirm: "Clear saved positions and sizes?",
  resetYes: "Reset",
  resetNo: "Cancel",
  empty: "Nothing to show yet",
  emptyAction: "Turn on a source in Settings",
  loadError: "Could not load posts",
  retry: "Retry",
  recenter: "Recenter",
  emptyBoard: "Nothing to show yet",
  fullscreenEnter: "Full screen",
  fullscreenExit: "Exit full screen",
}

async function readFile(url) {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error(url)
  return response.json()
}

function showStatus(mode) {
  if (!statusEl) return
  statusEl.hidden = mode === "hidden"
  statusEl.dataset.state = mode
  const recenter = document.querySelector("#recenter")
  if (mode !== "hidden" && recenter) recenter.hidden = true
  if (!statusTitle || !statusAction) return
  if (mode === "empty") {
    statusTitle.textContent = labels.emptyBoard || labels.empty
    statusAction.hidden = false
    statusAction.dataset.action = allItems.length ? "settings" : "intake"
    statusAction.textContent = allItems.length ? "Change source filters" : "Add your first links"
  } else if (mode === "error") {
    statusTitle.textContent = labels.loadError
    statusAction.hidden = false
    statusAction.dataset.action = "retry"
    statusAction.textContent = labels.retry
  } else {
    statusAction.hidden = true
  }
  if (statusLive) {
    if (mode === "loading") statusLive.textContent = "Loading"
    else if (mode === "empty") statusLive.textContent = statusTitle.textContent
    else if (mode === "error") statusLive.textContent = statusTitle.textContent
    else statusLive.textContent = ""
  }
}

function applyUi(ui) {
  const labels = { ...FALLBACK_LABELS, ...(ui.labels || {}) }
  if (ui.title) document.title = ui.title
  const description = document.querySelector('meta[name="description"]')
  if (description && ui.description) description.setAttribute("content", ui.description)
  const mark = ui.mark === "text" ? "text" : "logo"
  document.documentElement.dataset.mark = mark
  const name = ui.label || ui.title || "Pinfield"
  const brandText = document.querySelector(".brand-text")
  if (brandText) brandText.textContent = name
  const logo = document.querySelector(".brand-logo-light")
  if (logo) logo.alt = name
  for (const node of document.querySelectorAll("[data-ui-label]")) {
    const value = labels[node.dataset.uiLabel]
    if (!value) continue
    node.setAttribute("aria-label", value)
    if (node.id === "recenter") node.textContent = value
  }
  for (const node of document.querySelectorAll("[data-ui-tip]")) {
    const value = labels[node.dataset.uiTip]
    if (value) node.dataset.tip = value
  }
  return labels
}

let allItems = []
let themeFile = { order: [], themes: [] }
let unmount = () => {}
let mounted = false
let labels = FALLBACK_LABELS
let settingsReady = false
let starting = false

function showBoard() {
  unmount()
  mounted = false
  const items = allItems.filter((item) => visibleItem(item))
  const world = viewport.querySelector(".world")
  if (!items.length) {
    if (world) world.replaceChildren()
    showStatus("empty")
    return
  }
  showStatus("hidden")
  unmount = mountBoard(viewport, items, themeFile) || (() => {})
  mounted = true
}

async function start() {
  if (starting) return
  starting = true
  showStatus("loading")
  try {
    let ui = { title: "Pinfield", label: "Pinfield", mark: "logo", labels: {} }
    try {
      ui = await readFile("data/ui.json")
    } catch {
      ui = { title: "Pinfield", label: "Pinfield", mark: "logo", labels: {} }
    }
    labels = applyUi(ui)

    try {
      themeFile = await readFile("data/themes.json")
    } catch {
      themeFile = { order: [], themes: [] }
    }
    mountIntake(records => {
      const themeList = Array.isArray(themeFile.themes) ? themeFile.themes : []
      allItems = [...records].reverse().map((record, index) => {
        const item = normalizeItem(toCanvasRecord(record), record.source, index)
        const theme = classifyItem(item, themeList)
        item.theme = theme.id
        item.themeLabel = theme.label
        return item
      })
      if (updatedEl) updatedEl.textContent = allItems.length
        ? allItems.length + (allItems.length === 1 ? " saved link" : " saved links")
        : "Private on this browser"
      showBoard()
    })
  } catch {
    showStatus("error")
  } finally {
    starting = false
    ensureSettings()
  }
}

function ensureSettings() {
  if (settingsReady) return
  settingsReady = true
  watchSettings()
}

let previous = readSettings()

function watchSettings() {
  mountSettings({
    labels,
    onChange(next) {
      const filterChanged = next.showInstagram !== previous.showInstagram || next.showThreads !== previous.showThreads
      previous = next
      if (filterChanged) showBoard()
    },
    onReset() {
      if (!mounted) clearStoredLayout()
      document.dispatchEvent(new CustomEvent("pinfield-reset"))
    },
  })
  mountFullscreen({ enter: labels.fullscreenEnter, exit: labels.fullscreenExit })
}

statusAction?.addEventListener("click", () => {
  if (statusAction.dataset.action === "retry") start()
  else if (statusAction.dataset.action === "intake") document.querySelector("#intake-open")?.click()
  else {
    const button = document.querySelector("#settings")
    if (button && button.getAttribute("aria-expanded") !== "true") button.click()
  }
})

start()
