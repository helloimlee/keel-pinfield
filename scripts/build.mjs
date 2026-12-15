import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dist = path.join(root, "dist")
const config = JSON.parse(await readFile(path.join(root, "pinfield.config.json"), "utf8"))
const ui = {
  title: config.title, label: config.label, mark: config.mark,
  description: config.description, labels: config.labels,
}
await rm(dist, { recursive: true, force: true })
await cp(path.join(root, "src"), dist, { recursive: true })
await mkdir(path.join(dist, "data"), { recursive: true })
await cp(path.join(root, "data", "themes.json"), path.join(dist, "data", "themes.json"))
await writeFile(path.join(dist, "data", "ui.json"), JSON.stringify(ui, null, 2) + "\n")
console.log("Built Keel Board without saved content.")
