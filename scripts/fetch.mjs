import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const API = "https://api.x.com/2"
const MEDIA_HOST = "pbs.twimg.com"
const VIDEO_HOST = "video.twimg.com"

function loadEnvFile() {
  return readFile(path.join(root, ".env"), "utf8")
    .then((text) => {
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue
        const eq = trimmed.indexOf("=")
        const key = trimmed.slice(0, eq).trim()
        let value = trimmed.slice(eq + 1).trim()
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        if (!process.env[key]) process.env[key] = value
      }
    })
    .catch(() => {})
}

function hostname(url) {
  try {
    return new URL(url).hostname
  } catch {
    return ""
  }
}

function bestMp4(media) {
  const variants = Array.isArray(media.variants) ? media.variants : []
  const files = variants.filter((variant) => String(variant.content_type || "").includes("mp4") && variant.url && hostname(variant.url) === VIDEO_HOST)
  files.sort((a, b) => (b.bit_rate || 0) - (a.bit_rate || 0))
  return files[0]?.url || ""
}

function photoUrl(media) {
  const candidate = media.type === "photo" ? media.url : media.preview_image_url || media.url
  return hostname(candidate) === MEDIA_HOST ? candidate : ""
}

async function readConfig() {
  return JSON.parse(await readFile(path.join(root, "pinfield.config.json"), "utf8"))
}

async function refreshAccessToken() {
  const refreshToken = process.env.X_REFRESH_TOKEN
  const clientId = process.env.X_CLIENT_ID
  if (!refreshToken || !clientId) return process.env.X_ACCESS_TOKEN || ""
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: clientId,
  })
  const headers = { "Content-Type": "application/x-www-form-urlencoded" }
  if (process.env.X_CLIENT_SECRET) {
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${process.env.X_CLIENT_SECRET}`).toString("base64")}`
  }
  const response = await fetch(`${API}/oauth2/token`, { method: "POST", headers, body })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(`X token refresh failed (${response.status}). Check X_CLIENT_ID, X_CLIENT_SECRET, and X_REFRESH_TOKEN.`)
  }
  if (payload.refresh_token && payload.refresh_token !== refreshToken) {
    const cacheDir = path.join(root, "data", "cache")
    await mkdir(cacheDir, { recursive: true })
    await writeFile(path.join(cacheDir, "oauth.json"), `${JSON.stringify({ refresh_token: payload.refresh_token, updated_at: new Date().toISOString() })}\n`, { mode: 0o600 })
    console.warn("X returned a new refresh token and saved it in data/cache/oauth.json. Update the X_REFRESH_TOKEN secret before the next run. That file is gitignored.")
  }
  return payload.access_token || process.env.X_ACCESS_TOKEN || ""
}

async function apiGet(pathname, token, params) {
  const url = new URL(`${API}${pathname}`)
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value)
  }
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = payload.detail || payload.title || payload.error_description || response.statusText
    throw new Error(`X API ${response.status} on ${pathname}: ${detail}`)
  }
  return payload
}

async function resolveUserId(token, config) {
  const fromEnv = process.env.X_USER_ID || config.xUserId
  if (fromEnv) return String(fromEnv)
  const handle = (process.env.X_HANDLE || config.xHandle || "").replace(/^@/, "")
  if (handle) {
    const payload = await apiGet(`/users/by/username/${encodeURIComponent(handle)}`, token, { "user.fields": "id,name,username" })
    if (!payload.data?.id) throw new Error(`No X user found for @${handle}`)
    return payload.data.id
  }
  const me = await apiGet("/users/me", token, { "user.fields": "id,name,username" })
  if (!me.data?.id) throw new Error("Could not resolve the X user. Set X_USER_ID or xHandle.")
  return me.data.id
}

function toItem(tweet, includes, source) {
  const users = new Map((includes.users || []).map((user) => [user.id, user]))
  const media = new Map((includes.media || []).map((entry) => [entry.media_key, entry]))
  const author = users.get(tweet.author_id) || {}
  const keys = tweet.attachments?.media_keys || []
  const links = (tweet.entities?.urls || []).map((entry) => entry.expanded_url || entry.url).filter(Boolean)
  return {
    id: tweet.id,
    url: author.username ? `https://x.com/${author.username}/status/${tweet.id}` : `https://x.com/i/status/${tweet.id}`,
    author: { name: author.name || "", handle: author.username || "" },
    created_at: tweet.created_at || "",
    added_at: tweet.created_at || "",
    text: tweet.text || "",
    title: "",
    lang: tweet.lang || "",
    media: keys.map((key) => media.get(key)).filter(Boolean).map((entry) => ({
      type: entry.type || "photo",
      url: photoUrl(entry),
      width: entry.width || 0,
      height: entry.height || 0,
      alt: entry.alt_text || "",
      video_url: entry.type === "video" || entry.type === "animated_gif" ? bestMp4(entry) : "",
    })).filter((entry) => entry.url || entry.video_url),
    quoted: null,
    links,
    metrics: tweet.public_metrics || {},
    kind: "",
    source,
  }
}

async function pull(pathname, token, source) {
  const items = []
  let tokenPage = ""
  const query = {
    max_results: "100",
    "tweet.fields": "created_at,text,entities,attachments,lang,public_metrics,author_id",
    expansions: "attachments.media_keys,author_id",
    "media.fields": "url,preview_image_url,width,height,type,variants,alt_text",
    "user.fields": "name,username",
  }
  for (let page = 0; page < 5; page += 1) {
    const payload = await apiGet(pathname, token, { ...query, pagination_token: tokenPage })
    const includes = payload.includes || {}
    for (const tweet of payload.data || []) items.push(toItem(tweet, includes, source))
    tokenPage = payload.meta?.next_token || ""
    if (!tokenPage) break
  }
  return items
}

await loadEnvFile()
const config = await readConfig()
const token = await refreshAccessToken()
if (!token) {
  console.error("Missing X_ACCESS_TOKEN or X_REFRESH_TOKEN. Copy .env.example to .env and fill in the OAuth user tokens.")
  process.exit(1)
}

const userId = await resolveUserId(token, config)
const likeLimit = Number.isFinite(config.likeLimit) ? config.likeLimit : 20
const bookmarks = await pull(`/users/${encodeURIComponent(userId)}/bookmarks`, token, "x")
const likes = likeLimit > 0 ? await pull(`/users/${encodeURIComponent(userId)}/liked_tweets`, token, "like") : []
const cacheDir = path.join(root, "data", "cache")
await mkdir(cacheDir, { recursive: true })
const generatedAt = new Date().toISOString()
await writeFile(path.join(cacheDir, "bookmarks.json"), `${JSON.stringify({ generated_at: generatedAt, items: bookmarks }, null, 2)}\n`)
await writeFile(path.join(cacheDir, "likes.json"), `${JSON.stringify({ generated_at: generatedAt, items: likes }, null, 2)}\n`)
console.log(`Fetched ${bookmarks.length} bookmarks and ${likes.length} likes into data/cache/. Run npm run build to publish only the posts that fit on the board.`)
