import { createReadStream, existsSync } from "node:fs"
import { createServer } from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { spawn } from "node:child_process"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dist = path.join(root, "dist")
const port = Number(process.env.PORT) || 4173

await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ["scripts/build.mjs"], { cwd: root, stdio: "inherit" })
  child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`build exited ${code}`))))
})

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
}

createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1")
  let relative
  try { relative = decodeURIComponent(url.pathname) } catch {
    response.writeHead(400)
    response.end("Bad request")
    return
  }
  if (relative.endsWith("/")) relative += "index.html"
  const file = path.normalize(path.join(dist, relative))
  if (!file.startsWith(dist + path.sep) || !existsSync(file)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Referrer-Policy": "no-referrer" })
    response.end("Not found")
    return
  }
  response.writeHead(200, {
    "Content-Type": types[path.extname(file)] || "application/octet-stream",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  })
  createReadStream(file).pipe(response)
}).listen(port, "127.0.0.1", () => {
  console.log(`Keel Board is at http://127.0.0.1:${port}/`)
})
