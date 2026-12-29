// Bake the local-patch overlay into dist/ so an electron-builder full build ships a
// self-contained patched app (hover-to-play video, Referer injector, Eagle import,
// manual/auto backup). Idempotent: safe to run after every webpack rebuild.
//
// Mirrors the index.html / file steps of local-patch/inject.mjs "apply", but writes
// straight into the packaged dist/ instead of an asar.
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, "..")
const patchSrc = path.join(root, "local-patch", "patch")
const dist = path.join(root, "dist")
const FILES = ["patch-main.js", "patch-renderer.js", "patch.css"]

for (const name of FILES) {
  fs.copyFileSync(path.join(patchSrc, name), path.join(dist, name))
}

const htmlPath = path.join(dist, "index.html")
let html = fs.readFileSync(htmlPath, "utf8")

// strip previous injections so repeated runs stay clean
html = html.replace(/\s*<link[^>]*href="patch\.css"[^>]*>/gi, "")
html = html.replace(
  /\s*<script[^>]*src="patch-renderer\.js"[^>]*><\/script>/gi,
  ""
)

// CSP: touch only the meta content attribute; stop at the closing quote so the
// regex can never bleed into the document tags.
html = html.replace(
  /<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/i,
  meta => {
    let m = meta
    // drop any existing media-src directive within the attribute
    m = m.replace(/;\s*media-src[^;"]*/gi, "")
    m = m.replace(/(content="[^"]*)(")/i, "$1; media-src https: http: blob:$2")
    return m
  }
)

if (!/href="patch\.css"/i.test(html)) {
  html = html.replace(
    /(<link[^>]*href="index\.css"[^>]*>)/i,
    '$1<link rel="stylesheet" href="patch.css">'
  )
}
if (!/src="patch-renderer\.js"/i.test(html)) {
  html = html.replace(
    /(<script[^>]*src="index\.js"[^>]*><\/script>)/i,
    '$1<script defer="defer" src="patch-renderer.js"></script>'
  )
}
fs.writeFileSync(htmlPath, html)

const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8")
)
if (pkg.main !== "./dist/patch-main.js") {
  throw new Error('package.json main must be "./dist/patch-main.js"')
}
for (const n of FILES) {
  if (!fs.existsSync(path.join(dist, n))) throw new Error("missing " + n)
}
if (!/media-src/i.test(html)) throw new Error("media-src missing from CSP")
if (!/patch\.css/i.test(html)) throw new Error("patch.css missing")
if (!/patch-renderer\.js/i.test(html)) throw new Error("patch-renderer.js missing")
console.log("bake ok: " + FILES.join(", "))
