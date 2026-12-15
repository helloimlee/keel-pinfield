import { clearStoredLayout, mountBoard } from "./board.js"
import { mountFullscreen } from "./fullscreen.js"
import { mergeItems, normalizeItem, unwrapFile, withLikes } from "./normalize.js"
import { applyPlayback } from "./render.js"
import { applyAppearance, configureSettings, mountSettings, readSettings, syncMotionClass, visibleItem } from "./settings.js"
import { formatUpdateStamp } from "./text.js"
import { classifyItem } from "./themes.js"

configureSettings("pinfield.settings.v1")
applyAppearance()
syncMotionClass()

const viewport = document.querySelector("#viewport")
const updatedEl = document.querySelector("#issue-updated")

const FALLBACK_LABELS = {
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
  empty: "Nothing to show with these settings.",
  loadError: "The board could not be loaded.",
  emptyBoard: "No posts yet.",
  fullscreenEnter: "Full screen",
  fullscreenExit: "Exit full screen",
}

async function readFile(url) {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error(url)
  return response.json()
}

function showNote(text) {
  const note = document.createElement("p")
  note.className = "notice"
  note.textContent = text
  viewport.querySelector(".world").replaceChildren(note)
}

function applyUi(ui) {
  const labels = { ...FALLBACK_LABELS, ...(ui.labels || {}) }
  if (ui.title) document.title = ui.title
  const description = document.querySelector('meta[name="description"]')
  if (description && ui.description) description.setAttribute("content", ui.description)
  const brand = document.querySelector("#brand")
  if (brand) brand.textContent = ui.label || ui.title || "Pinfield"
  for (const node of document.querySelectorAll("[data-ui-label]")) {
    const value = labels[node.dataset.uiLabel]
    if (value) node.setAttribute("aria-label", value)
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

function showBoard() {
  unmount()
  mounted = false
  const items = allItems.filter((item) => visibleItem(item))
  if (!items.length) {
    showNote(labels.empty)
    return
  }
  unmount = mountBoard(viewport, items, themeFile) || (() => {})
  mounted = true
}

async function start() {
  let ui = { title: "Pinfield", label: "Pinfield", labels: {} }
  try {
    ui = await readFile("data/ui.json")
  } catch {
    ui = { title: "Pinfield", label: "Pinfield", labels: {} }
  }
  labels = applyUi(ui)

  let board
  try {
    board = await readFile("data/board.json")
  } catch {
    showNote(labels.loadError)
    return
  }

  const books = unwrapFile(board.bookmarks || [])
  const threads = board.threads === false ? { generated_at: null, items: [] } : unwrapFile(board.threads || [])
  const likes = unwrapFile(board.likes || [])
  const bookmarks = mergeItems(
    books.items.map((item, index) => normalizeItem(item, "x", index)),
    threads.items.map((item, index) => normalizeItem(item, "threads", index)),
    board.bookmarkLimit,
  )
  const items = withLikes(
    bookmarks,
    likes.items.map((item, index) => normalizeItem(item, "like", index)),
    board.likeLimit,
  )
  try {
    themeFile = await readFile("data/themes.json")
  } catch {
    themeFile = { order: [], themes: [] }
  }
  const themeList = Array.isArray(themeFile.themes) ? themeFile.themes : []
  for (const item of items) {
    const theme = classifyItem(item, themeList)
    item.theme = theme.id
    item.themeLabel = theme.label
  }
  const updateLabel = formatUpdateStamp(board.generated_at || "")
  if (updateLabel && updatedEl) updatedEl.textContent = updateLabel
  allItems = items
  if (!allItems.length) {
    showNote(labels.emptyBoard)
    return
  }
  showBoard()
}

let previous = readSettings()

function watchSettings() {
  mountSettings({
    labels,
    onChange(next) {
      const filterChanged = next.showLikes !== previous.showLikes || next.showX !== previous.showX || next.showThreads !== previous.showThreads
      previous = next
      if (filterChanged) showBoard()
      else applyPlayback(viewport.querySelector(".world"))
    },
    onReset() {
      if (!mounted) clearStoredLayout()
      document.dispatchEvent(new CustomEvent("pinfield-reset"))
    },
  })
  mountFullscreen({ enter: labels.fullscreenEnter, exit: labels.fullscreenExit })
}

start()
  .then(() => {
    previous = readSettings()
    watchSettings()
  })
  .catch(() => {
    watchSettings()
  })
