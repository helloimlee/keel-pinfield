function fold(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function themeHaystack(item) {
  const author = item?.author || {}
  const parts = [item?.text, item?.title, author.name, author.handle, item?.url, ...(item?.links || [])]
  return fold(parts.filter(Boolean).join("\n"))
}

export function keywordHits(haystack, keyword) {
  const needle = fold(keyword)
  if (!needle) return false
  if (needle.startsWith(".")) return haystack.includes(needle)
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}(?:[^a-z0-9]|$)`, "i")
  return pattern.test(haystack)
}

const OTHER = { id: "other", label: "Autre" }

export function classifyItem(item, themes) {
  const list = Array.isArray(themes) ? themes : []
  const haystack = themeHaystack(item)
  let best = null
  let bestScore = 0
  for (const theme of list) {
    if (!theme || theme.id === "other") continue
    const keywords = Array.isArray(theme.keywords) ? theme.keywords : []
    let score = 0
    for (const keyword of keywords) {
      if (keywordHits(haystack, keyword)) score += 1
    }
    if (score > bestScore) {
      best = theme
      bestScore = score
    }
  }
  if (best) return { id: best.id, label: best.label || best.id }
  const fallback = list.find((theme) => theme && theme.id === "other")
  return fallback ? { id: fallback.id, label: fallback.label || OTHER.label } : OTHER
}

export function themeOrder(file) {
  const themes = Array.isArray(file?.themes) ? file.themes : []
  const byId = new Map(themes.map((theme) => [theme.id, theme]))
  const listed = Array.isArray(file?.order) ? file.order : themes.map((theme) => theme.id)
  const ordered = []
  for (const id of listed) {
    const theme = byId.get(id)
    if (theme) ordered.push(theme)
  }
  for (const theme of themes) {
    if (!ordered.some((item) => item.id === theme.id)) ordered.push(theme)
  }
  if (!ordered.some((theme) => theme.id === "other")) ordered.push(OTHER)
  return ordered
}
