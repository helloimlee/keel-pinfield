const threadHosts = new Set(["threads.com", "www.threads.com", "threads.net", "www.threads.net"])
const instagramHosts = new Set(["instagram.com", "www.instagram.com"])
export const STORAGE_KEY = "keel.pinfield.saved.v1"
export const MAX_ITEMS = 1000

export function parseLink(value) {
  if (typeof value !== "string" || value.length > 2048) return null
  let input
  try { input = new URL(value.trim()) } catch { return null }
  if (input.protocol !== "https:" || input.port || input.username || input.password) return null
  if (threadHosts.has(input.hostname)) {
    const m = /^\/@([a-zA-Z0-9_.]{1,64})\/post\/([a-zA-Z0-9_-]{1,64})\/?$/.exec(input.pathname)
    if (!m) {
      const share = /^\/share\/([a-zA-Z0-9_-]{1,128})\/?$/.exec(input.pathname)
      if (!share) return null
      return { id: "threads-share:" + share[1], source: "threads", handle: "", url: "https://www.threads.com/share/" + share[1] }
    }
    const handle = m[1].toLowerCase(), code = m[2]
    return { id: "threads:" + code, source: "threads", handle, url: "https://www.threads.com/@" + handle + "/post/" + code }
  }
  if (instagramHosts.has(input.hostname)) {
    const m = /^\/reels?\/([a-zA-Z0-9_-]{1,64})\/?$/.exec(input.pathname)
    if (!m) return null
    return { id: "instagram:" + m[1], source: "instagram", handle: "", url: "https://www.instagram.com/reel/" + m[1] + "/" }
  }
  return null
}

// Fragments are not sent to the site server. Never fetch the shared URL.
export function readShareFragment(hash) {
  if (!hash.startsWith("#save=")) return null
  if (hash.length > 12000) return []
  let decoded
  try { decoded = decodeURIComponent(hash.slice(6)) } catch { return [] }
  const candidates = decoded.match(/https:\/\/[^\s<>"']+/gi) ?? []
  const links = new Map()
  for (const candidate of candidates.slice(0, 25)) {
    const link = parseLink(candidate.replace(/[),.;!?\]]+$/, ""))
    if (link && !links.has(link.id)) links.set(link.id, link.url)
  }
  return [...links.values()]
}

function cleanNote(value) {
  return typeof value === "string" ? value.trim().slice(0, 500) : ""
}

export function importRecords(previous, records, now = new Date().toISOString()) {
  const items = [...previous]
  const ids = new Set(items.map(item => item.id))
  const report = { added: 0, duplicate: 0, unsupported: 0, full: 0 }
  for (const record of records) {
    const candidate = typeof record === "string" ? { url: record } : record
    const link = parseLink(candidate?.url)
    if (!link) { report.unsupported++; continue }
    if (ids.has(link.id)) { report.duplicate++; continue }
    if (items.length >= MAX_ITEMS) { report.full++; continue }
    const addedAt = typeof candidate.addedAt === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(candidate.addedAt) && Number.isFinite(Date.parse(candidate.addedAt)) ? candidate.addedAt : now
    items.push({ ...link, note: cleanNote(candidate.note), addedAt })
    ids.add(link.id)
    report.added++
  }
  return { items, report }
}

export function readSaved(storage) {
  const value = JSON.parse(storage.getItem(STORAGE_KEY) || "[]")
  if (!Array.isArray(value)) throw new Error("Saved items are not a list.")
  return importRecords([], value).items
}

export function writeSaved(storage, items) {
  storage.setItem(STORAGE_KEY, JSON.stringify(items))
}

export function toCanvasRecord(item) {
  const sourceName = item.source === "instagram" ? "Instagram Reel" : item.id.startsWith("threads-share:") ? "Threads share link" : "Threads post"
  return {
    id: item.id, source: item.source, kind: item.source === "instagram" ? "reel" : "",
    url: item.url, added_at: item.addedAt,
    author: item.handle ? { handle: item.handle } : { name: sourceName },
    text: item.note || sourceName, keelNote: true,
  }
}
