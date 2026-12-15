const REL_DATE = /^\d{1,2}\s*[hdwm]$/i
const ABS_DATE = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/
const CHROME_LINE = /^(read more|see more|lire la suite|voir plus|voir la suite|translate|ai content|ai info|spoiler)$/i
const COUNT_LINE = /^\d+(?:[.,]\d+)?\s*[kKmM]?$/
const REPLY_LINE = /^(?:replying to @\S+|reply to @\S+|reply to unavailable post)$/i

export function slug(value) {
  return String(value || "")
    .replace(/^@/, "")
    .trim()
    .toLowerCase()
}

export function decodeEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
}

function isDateLine(line) {
  return REL_DATE.test(line) || ABS_DATE.test(line)
}

export function looksLikeRawThread(text, handle, name) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length < 2) return false
  const first = slug(lines[0])
  if (!first || (first !== slug(handle) && first !== slug(name))) return false
  return lines.slice(1, 4).some(isDateLine)
}

export function cleanThreadText(text, handle, name) {
  if (!text) return ""
  const normalized = String(text)
    .replace(/\u2028|\u2029/g, " ")
    .replace(/\u00a0/g, " ")
  if (!looksLikeRawThread(normalized, handle, name)) return normalized.trim()

  const lines = normalized.split(/\r?\n/)
  let dateAt = -1
  const limit = Math.min(lines.length, 8)
  for (let i = 1; i < limit; i += 1) {
    if (isDateLine(lines[i].trim())) {
      dateAt = i
      break
    }
  }
  let body = (dateAt >= 0 ? lines.slice(dateAt + 1) : lines.slice(1)).map((line) =>
    line.replace(/\s+$/g, ""),
  )
  while (body.length && !body[0].trim()) body.shift()
  if (body.length && REPLY_LINE.test(body[0].trim())) body.shift()
  while (body.length && !body[0].trim()) body.shift()

  body = body.filter((line) => {
    const trimmed = line.trim()
    if (!trimmed) return true
    if (trimmed === "/") return false
    if (/^\d+\s*\/\s*\d+$/.test(trimmed)) return false
    if (COUNT_LINE.test(trimmed)) return false
    if (CHROME_LINE.test(trimmed)) return false
    if (REPLY_LINE.test(trimmed)) return false
    return true
  })

  if (body.length) {
    const last = body.length - 1
    body[last] = body[last].replace(/\s*\b(?:read more|see more|lire la suite)\s*$/i, "")
  }
  while (body.length && (!body[body.length - 1].trim() || COUNT_LINE.test(body[body.length - 1].trim()))) {
    body.pop()
  }
  while (body.length && !body[0].trim()) body.shift()
  return body.join("\n").replace(/\n{3,}/g, "\n\n").trim()
}

export function wordCount(text) {
  const stripped = String(text || "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@][\p{L}\p{N}_]+/gu, " ")
  const words = stripped.match(/[\p{L}\p{N}]{2,}/gu)
  return words ? words.length : 0
}

export function softenUrls(text) {
  return String(text || "").replace(/https?:\/\/[^\s)]+/g, (raw) => {
    const trimmed = raw.replace(/[.,;:!?]+$/g, "")
    const trail = raw.slice(trimmed.length)
    try {
      return new URL(trimmed).hostname.replace(/^www\./, "") + trail
    } catch {
      return raw
    }
  })
}

export function paragraphLines(text) {
  const source = String(text || "").replace(/\r\n/g, "\n").trim()
  if (!source) return []
  return source
    .split(/\n{2,}/)
    .map((chunk) =>
      chunk
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length)
}

export function formatUpdateStamp(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const pick = (type) => parts.find((part) => part.type === type)?.value || ""
  return `Updated ${pick("day")} ${pick("month")} ${pick("year")} at ${pick("hour")}:${pick("minute")}`
}

export function formatIssueDate(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

export function formatPieceDate(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

export function monthKey(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "undated"
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
  }).format(date)
  return parts.slice(0, 7)
}

export function monthLabel(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Undated"
  const label = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
  }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function safeHttpUrl(value) {
  if (!value || typeof value !== "string") return ""
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" && url.protocol !== "http:") return ""
    return url.href
  } catch {
    return ""
  }
}

export function storyParts(text, title) {
  const flat = String(text || "").replace(/\s+/g, " ").trim()
  if (title) return { headline: title, body: flat }
  if (!flat) return { headline: "", body: "" }
  const match = flat.match(/^(.+?[.!?…])(?:\s+|$)/)
  if (match && match[1].length >= 12 && match[1].length <= 180 && match[1].length < flat.length - 1) {
    return { headline: match[1], body: flat.slice(match[1].length).trim() }
  }
  if (flat.length <= 180) return { headline: flat, body: "" }
  const cut = flat.slice(0, 148)
  const space = cut.lastIndexOf(" ")
  const headline = (space > 40 ? cut.slice(0, space) : cut).replace(/[,:;–—-]+$/g, "")
  return { headline, body: flat.slice(headline.length).replace(/^[\s,;:–—-]+/, "") }
}

export function hostnameOf(value) {
  const safe = safeHttpUrl(value)
  if (!safe) return ""
  try {
    return new URL(safe).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}
