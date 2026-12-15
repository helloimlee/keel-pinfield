import test from "node:test"
import assert from "node:assert/strict"
import { readShareFragment } from "../src/js/keel-data.js"

const fragment = value => "#save=" + encodeURIComponent(value)
test("prefills URLs or shared text for both platforms, deduped without trackers", () => {
  assert.deepEqual(readShareFragment(fragment(
    "A reference https://www.threads.net/@Example/post/ABC?igsh=secret\n" +
    "https://threads.com/@example/post/ABC\n(https://instagram.com/reel/QRS/?igsh=secret)."
  )), ["https://www.threads.com/@example/post/ABC", "https://www.instagram.com/reel/QRS/"])
})
test("ignores ordinary page anchors and malformed or unsupported input", () => {
  assert.equal(readShareFragment("#board"), null)
  assert.deepEqual(readShareFragment("#save=%E0%A4%A"), [])
  assert.deepEqual(readShareFragment(fragment("https://threads.com.evil.test/@a/post/x javascript:alert(1)")), [])
  assert.deepEqual(readShareFragment("#save=" + "x".repeat(12000)), [])
})

test("retains opaque Threads shares without resolving or exposing tracking", () => {
  assert.deepEqual(readShareFragment(fragment("https://threads.com/share/_ref?igsh=tracker https://www.threads.net/share/_ref/")), ["https://www.threads.com/share/_ref"])
})
