import { importRecords, MAX_ITEMS, readSaved, readShareFragment, STORAGE_KEY, writeSaved } from "./keel-data.js"

export function mountIntake(onChange) {
  const drawer = document.querySelector("#intake")
  const trigger = document.querySelector("#intake-open")
  const form = document.querySelector("#intake-form")
  const urls = document.querySelector("#intake-links")
  const note = document.querySelector("#intake-note")
  const feedback = document.querySelector("#intake-feedback")
  const list = document.querySelector("#intake-list")
  const file = document.querySelector("#intake-file")
  const backup = document.querySelector("#intake-backup")
  let items = []
  let canWrite = true
  let editing = ""

  function render() {
    backup.disabled = !items.length
    list.replaceChildren()
    if (!items.length) return
    for (const item of [...items].reverse()) {
      const row = document.createElement("li")
      const label = document.createElement("a")
      label.href = item.url
      label.target = "_blank"
      label.rel = "noopener noreferrer"
      label.textContent = item.note || (item.source === "threads" ? (item.handle ? "Threads post by @" + item.handle : "Threads share link") : "Instagram Reel")
      const remove = document.createElement("button")
      remove.type = "button"
      remove.textContent = "Remove"
      remove.setAttribute("aria-label", "Remove " + label.textContent)
      remove.disabled = !canWrite
      remove.addEventListener("click", () => {
        if (!save(items.filter(candidate => candidate.id !== item.id))) return
        editing = ""
        feedback.textContent = "Link removed."
        urls.focus()
      })
      const edit = document.createElement("button")
      edit.type = "button"
      edit.textContent = "Edit note"
      edit.setAttribute("aria-label", "Edit note for " + label.textContent)
      edit.disabled = !canWrite
      edit.addEventListener("click", () => {
        editing = item.id
        urls.value = item.url
        note.value = item.note
        note.focus()
      })
      const copy = document.createElement("button")
      copy.type = "button"
      copy.textContent = "Copy for Keel"
      copy.setAttribute("aria-label", "Copy for Keel: " + label.textContent)
      copy.addEventListener("click", async () => {
        const draft = [
          "Reference: " + (item.source === "threads" ? "Threads post" : "Instagram Reel"),
          "Source: " + item.url,
          item.note ? "My note: " + item.note : "",
        ].filter(Boolean).join("\n")
        try {
          await navigator.clipboard.writeText(draft)
          feedback.textContent = "Copied the reference. Paste it into Keel when you’re ready."
        } catch {
          downloadFile(draft + "\n", "keel-reference.txt", "text/plain")
          feedback.textContent = "Clipboard unavailable. Your reference was downloaded instead."
        }
      })
      const options = document.createElement("div")
      options.className = "intake-actions"
      options.append(copy, edit, remove)
      row.append(label, options)
      list.append(row)
    }
  }

  function save(next) {
    if (!canWrite) return false
    try {
      writeSaved(localStorage, next)
    } catch {
      feedback.textContent = "Couldn’t save on this browser. Your existing links haven’t changed."
      return false
    }
    items = next
    render()
    onChange(items)
    return true
  }

  function add(records) {
    if (!canWrite) return false
    const result = importRecords(items, records)
    if (result.report.added && !save(result.items)) return false
    const { added, duplicate, unsupported, full } = result.report
    feedback.textContent = [
      added ? added + " added" : "", duplicate ? duplicate + " already saved" : "",
      unsupported ? unsupported + " unsupported link(s). Use the full Threads post or Instagram Reel URL" : "",
      full ? full + " over the " + MAX_ITEMS + "-link limit" : "",
    ].filter(Boolean).join(". ") || "No links found."
    return added > 0
  }

  function refresh() {
    try {
      items = readSaved(localStorage)
      canWrite = true
    } catch {
      items = []
      canWrite = false
      feedback.textContent = "Couldn’t open links saved on this browser. No saved data was overwritten."
    }
    form.querySelector('button[type="submit"]').disabled = !canWrite
    file.disabled = !canWrite
    render()
    onChange(items)
  }

  trigger.addEventListener("click", () => {
    drawer.showModal()
    urls.focus()
  })
  drawer.querySelector("#intake-close").addEventListener("click", () => drawer.close())
  drawer.addEventListener("close", () => { editing = ""; form.reset() })
  form.addEventListener("submit", event => {
    event.preventDefault()
    const values = urls.value.split(/\s+/).filter(Boolean)
    const existing = items.find(item => item.id === editing)
    if (existing && values.length === 1 && values[0] === existing.url) {
      if (!save(items.map(item => item.id === editing ? { ...item, note: note.value.trim().slice(0, 500) } : item))) return
      feedback.textContent = "Note updated."
      editing = ""
      form.reset()
      urls.focus()
      return
    }
    editing = ""
    if (add(values.map(url => ({ url, note: note.value })))) {
      form.reset()
      urls.focus()
    }
  })
  file.addEventListener("change", async () => {
    const choice = file.files[0]
    file.value = ""
    if (!choice) return
    if (choice.size > 1_000_000) { feedback.textContent = "Choose a JSON or text file under 1 MB."; return }
    try {
      const content = await choice.text()
      if (/\.json$/i.test(choice.name)) {
        const parsed = JSON.parse(content)
        const entries = Array.isArray(parsed) ? parsed : parsed?.items
        if (!Array.isArray(entries)) throw new Error("Expected a list.")
        add(entries)
      } else {
        add(content.split(/\s+/).filter(Boolean))
      }
    } catch {
      feedback.textContent = "Couldn’t read that file. Use a Keel JSON backup or a text file of links."
    }
  })
  function downloadFile(content, filename, type) {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  backup.addEventListener("click", () => {
    downloadFile(JSON.stringify({ version: 1, items }, null, 2), "keel-board-backup.json", "application/json")
  })
  window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY || event.key === null) refresh()
  })
  function receiveSharedLink() {
    const links = readShareFragment(location.hash)
    if (links === null) return
    history.replaceState(history.state, "", location.pathname + location.search)
    // Preserve an unsaved draft if another item was shared into this tab.
    if (links.length) {
      urls.value = [urls.value.trim(), ...links].filter(Boolean).join("\n").slice(0, 25000)
      editing = ""
    }
    if (!drawer.open) drawer.showModal()
    feedback.textContent = links.length
      ? "Link ready. Add a note if you like, then tap Save to board."
      : "Couldn’t read that link. Open the original post or Reel and copy its full link."
    urls.focus()
  }
  refresh()
  receiveSharedLink()
  window.addEventListener("hashchange", receiveSharedLink)
}
