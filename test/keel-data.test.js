import test from "node:test"
import assert from "node:assert/strict"
import { importRecords, MAX_ITEMS, parseLink, readSaved, toCanvasRecord, writeSaved } from "../src/js/keel-data.js"

test("normalizes both sources and drops tracking", () => {
  assert.deepEqual(parseLink("https://www.threads.net/@Sample/post/Thread_1/?x=1#foo"), {
    id:"threads:Thread_1", source:"threads", handle:"sample", url:"https://www.threads.com/@sample/post/Thread_1",
  })
  assert.equal(parseLink("https://instagram.com/reels/Reel_1/?igsh=abc").url, "https://www.instagram.com/reel/Reel_1/")
})

test("rejects unsupported sources and links requiring resolution", () => {
  for (const url of ["https://threads.com/t/123", "https://instagram.com/share/reel/123","https://instagram.com/p/123", "https://x.com/example/status/123", "http://instagram.com/reel/Reel_1/", "https://example.com/reel/Reel_1/", "https://threads.com:444/@sample/post/Thread_1","https://test@instagram.com/reel/Reel_1/"]) {
    assert.equal(parseLink(url), null, url)
  }
})

test("intake dedupes by stable platform ID and preserves the original note", () => {
  const first = importRecords([], [{ url:"https://threads.com/@sample/post/AA", note:"Nice grid" }]).items
  const later = importRecords(first, [
    { url:"https://threads.net/@other/post/AA?x=1", note:"Do not replace" },
    { url:"https://instagram.com/reels/AA", note:"Image rhythm" },
    {}, "not a link",
  ])
  assert.deepEqual(later.report, { added:1, duplicate:1, unsupported:2, full:0 })
  assert.equal(later.items[0].note, "Nice grid")
  assert.equal(toCanvasRecord(later.items[1]).kind,"reel")
})

test("storage round trip and business-size cap", () => {
  const values = new Map()
  const storage = { getItem:(key)=>values.get(key), setItem:(key,v)=>values.set(key,v) }
  const records = Array.from({ length:MAX_ITEMS+1 }, (_,i)=>"https://www.instagram.com/reel/Test"+i+"/")
  const result = importRecords([], records)
  assert.equal(result.report.full,1)
  writeSaved(storage,result.items)
  assert.deepEqual(readSaved(storage),result.items)
  values.set("keel.pinfield.saved.v1","broken")
  assert.throws(()=>readSaved(storage),SyntaxError)
})
