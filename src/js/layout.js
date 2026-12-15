export const GAP = 18
export const PAD = 16
export const ORIGIN_Y = 72
export const ZOOM_MIN = 0.4
export const ZOOM_MAX = 2.25
export const MIN_CARD = 120
export const MAX_CARD = 720
export const GROUP_GAP = 48
export const LABEL_H = 26
export const PILE_DX = 7
export const PILE_DY = 5
export const PILE_GAP = 72

export const MEDIA_GROUPS = [
  { id: "reel", label: "Instagram Reels" },
  { id: "video", label: "Videos" },
  { id: "gif", label: "GIF" },
  { id: "image", label: "Images" },
  { id: "multi", label: "Galleries" },
  { id: "text", label: "Text" },
]

export function columnCount(width) {
  if (width < 720) return 2
  if (width < 1100) return 3
  if (width < 1500) return 4
  if (width < 1900) return 5
  return 6
}

export function cardWidthFor(width) {
  const columns = columnCount(width)
  const inner = width - PAD * 2 - GAP * (columns - 1)
  const cardWidth = Math.min(360, Math.max(132, Math.floor(inner / columns)))
  return { columns, cardWidth }
}

export function overlaps(a, b, gap) {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
}

export function findSpot(width, height, rects, gap, originX, originY) {
  const right = rects.reduce((max, rect) => Math.max(max, rect.x + rect.w), originX + width)
  const bottom = rects.reduce((max, rect) => Math.max(max, rect.y + rect.h), originY)
  const step = 16
  for (let y = originY; y <= bottom + height; y += step) {
    for (let x = originX; x <= right; x += step) {
      const rect = { x, y, w: width, h: height }
      if (!rects.some((other) => overlaps(rect, other, gap))) return { x, y }
    }
  }
  return { x: originX, y: bottom + gap }
}

export function packMasonry(ids, heights, columns, cardWidth, originX, originY) {
  const columnsY = Array.from({ length: columns }, () => originY)
  const positions = {}
  ids.forEach((id, index) => {
    let column = 0
    for (let cursor = 1; cursor < columns; cursor += 1) {
      if (columnsY[cursor] < columnsY[column]) column = cursor
    }
    const x = originX + column * (cardWidth + GAP)
    const y = columnsY[column]
    const height = heights[id] || 180
    positions[id] = { x, y, z: index + 1 }
    columnsY[column] = y + height + GAP
  })
  return positions
}

export function clampCardWidth(value, fallback) {
  if (!Number.isFinite(value)) return fallback
  return Math.min(MAX_CARD, Math.max(MIN_CARD, value))
}

export function mediaKind(item) {
  if (item?.kind === "reel") return "reel"
  const media = item?.media || []
  if (!media.length) return "text"
  if (media.length > 1) return "multi"
  if (media[0].motion === "gif") return "gif"
  if (media[0].motion === "video") return "video"
  return "image"
}

export function placeNew(ids, sizes, saved, originX, originY) {
  const positions = {}
  const rects = []
  let maxZ = 1
  for (const id of ids) {
    const known = saved[id]
    const size = sizes[id] || { w: 180, h: 180 }
    if (!known || !Number.isFinite(known.x) || !Number.isFinite(known.y)) continue
    const pos = { x: known.x, y: known.y, z: Number.isFinite(known.z) ? known.z : 1 }
    if (Number.isFinite(known.w)) pos.w = clampCardWidth(known.w, size.w)
    positions[id] = pos
    rects.push({ x: pos.x, y: pos.y, w: size.w, h: size.h })
    if (pos.z > maxZ) maxZ = pos.z
  }
  for (const id of ids) {
    if (positions[id]) continue
    const size = sizes[id] || { w: 180, h: 180 }
    const spot = findSpot(size.w, size.h, rects, GAP, originX, originY)
    maxZ += 1
    positions[id] = { x: spot.x, y: spot.y, z: maxZ }
    rects.push({ x: spot.x, y: spot.y, w: size.w, h: size.h })
  }
  return positions
}

function candidateXs(placed, originX, width, maxWidth, gap) {
  if (width >= maxWidth - 1) return [originX]
  const limit = originX + Math.max(0, maxWidth - width)
  const xs = new Set([originX])
  for (const rect of placed) {
    const beside = rect.x + rect.w + gap
    if (beside <= limit + 0.01) xs.add(beside)
    if (rect.x > originX && rect.x <= limit + 0.01) xs.add(rect.x)
  }
  return [...xs]
}

export function packSized(entries, maxWidth, originX, originY, gap = GAP) {
  const positions = {}
  const placed = []
  entries.forEach((entry, index) => {
    const width = entry.w
    const height = entry.h
    let best = null
    for (const x of candidateXs(placed, originX, width, maxWidth, gap)) {
      let y = originY
      for (const rect of placed) {
        if (x < rect.x + rect.w + gap && rect.x < x + width + gap) y = Math.max(y, rect.y + rect.h + gap)
      }
      if (!best || y < best.y || (y === best.y && x < best.x)) best = { x, y }
    }
    positions[entry.id] = { x: best.x, y: best.y, z: index + 1 }
    placed.push({ x: best.x, y: best.y, w: width, h: height })
  })
  return positions
}

export function arrangeGroups(groups, viewWidth, originX, originY) {
  const clusters = []
  for (const group of groups) {
    if (!group.entries.length) continue
    const packed = packSized(group.entries, viewWidth, 0, 0, GAP)
    let minX = Infinity
    let minY = Infinity
    let maxX = 0
    let maxY = 0
    for (const entry of group.entries) {
      const pos = packed[entry.id]
      minX = Math.min(minX, pos.x)
      minY = Math.min(minY, pos.y)
      maxX = Math.max(maxX, pos.x + entry.w)
      maxY = Math.max(maxY, pos.y + entry.h)
    }
    clusters.push({
      label: group.label,
      packed,
      width: maxX - minX,
      height: maxY - minY,
      minX,
      minY,
    })
  }
  const positions = {}
  const labels = []
  let x = originX
  let y = originY
  let rowH = 0
  let z = 1
  for (const cluster of clusters) {
    if (x > originX && x + cluster.width > originX + viewWidth) {
      x = originX
      y += rowH + GROUP_GAP
      rowH = 0
    }
    const dx = x - cluster.minX
    const dy = y + LABEL_H - cluster.minY
    for (const [id, pos] of Object.entries(cluster.packed)) {
      positions[id] = { x: pos.x + dx, y: pos.y + dy, z }
      z += 1
    }
    labels.push({ label: cluster.label, x, y })
    rowH = Math.max(rowH, LABEL_H + cluster.height)
    x += cluster.width + GROUP_GAP
  }
  return { positions, labels }
}

export function cardTilt(id) {
  let hash = 2166136261
  const text = String(id)
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const step = (hash >>> 0) % 9
  return (step - 4) * 0.65
}

export function stackedPositions(memberIds, anchor, zBase) {
  const positions = {}
  memberIds.forEach((id, index) => {
    positions[id] = {
      x: anchor.x + index * PILE_DX,
      y: anchor.y + index * PILE_DY,
      z: zBase + index + 1,
      r: cardTilt(id),
    }
  })
  return positions
}

export function fannedPositions(memberIds, anchor, sizes, zBase) {
  const count = memberIds.length
  const positions = {}
  if (!count) return positions
  const cols = count <= 1 ? 1 : Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)
  let cellW = 1
  let cellH = 1
  for (const id of memberIds) {
    cellW = Math.max(cellW, sizes[id]?.w || 1)
    cellH = Math.max(cellH, sizes[id]?.h || 1)
  }
  const gridW = cols * cellW + (cols - 1) * GAP
  const gridH = rows * cellH + (rows - 1) * GAP
  const top = memberIds[count - 1]
  const originX = anchor.x + (sizes[top]?.w || cellW) / 2 - gridW / 2
  const originY = anchor.y + (sizes[top]?.h || cellH) / 2 - gridH / 2
  memberIds.forEach((id, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    const width = sizes[id]?.w || cellW
    const height = sizes[id]?.h || cellH
    positions[id] = {
      x: originX + col * (cellW + GAP) + (cellW - width) / 2,
      y: originY + row * (cellH + GAP) + (cellH - height) / 2,
      z: zBase + index + 1,
      r: 0,
    }
  })
  return positions
}

export function arrangePiles(piles, viewWidth, originX, originY) {
  const placed = []
  let x = originX
  let y = originY
  let rowH = 0
  for (const pile of piles) {
    const footprintW = pile.w + Math.max(0, pile.count - 1) * PILE_DX
    const footprintH = pile.h + Math.max(0, pile.count - 1) * PILE_DY
    if (x > originX && x + footprintW > originX + viewWidth) {
      x = originX
      y += rowH + PILE_GAP
      rowH = 0
    }
    placed.push({ ...pile, x, y, footprintW, footprintH })
    rowH = Math.max(rowH, footprintH + 22)
    x += footprintW + PILE_GAP
  }
  return placed
}

export function resizeCard(origin, corner, dx, dy, zoom) {
  const scale = zoom || 1
  const signX = corner === "ne" || corner === "se" ? 1 : -1
  const signY = corner === "sw" || corner === "se" ? 1 : -1
  const alongX = signX * (dx / scale)
  const alongY = signY * (dy / scale) * (origin.w / origin.h)
  const delta = Math.abs(alongX) >= Math.abs(alongY) ? alongX : alongY
  const width = clampCardWidth(origin.w + delta, origin.w)
  const height = origin.h * (width / origin.w)
  let x = origin.x
  let y = origin.y
  if (corner === "nw" || corner === "sw") x = origin.x + origin.w - width
  if (corner === "nw" || corner === "ne") y = origin.y + origin.h - height
  return { x, y, w: width, h: height }
}

export function rowPlan(count) {
  if (count <= 2) return [count]
  if (count === 5) return [2, 3]
  const rows = []
  let left = count
  if (left % 3 === 1) {
    rows.push(2, 2)
    left -= 4
  }
  while (left > 0) {
    if (left === 2) {
      rows.push(2)
      left -= 2
    } else {
      rows.push(3)
      left -= 3
    }
  }
  return rows
}

export const POSITION_LIMIT = 20000

export function usablePosition(saved) {
  if (!saved || typeof saved !== "object") return false
  if (!Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return false
  if (Math.abs(saved.x) > POSITION_LIMIT || Math.abs(saved.y) > POSITION_LIMIT) return false
  if (saved.w != null && (!Number.isFinite(saved.w) || saved.w < MIN_CARD || saved.w > MAX_CARD)) return false
  return true
}

export function soundGroups(groups) {
  if (!Array.isArray(groups) || !groups.length) return null
  const clean = []
  for (const item of groups) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null
    if (typeof item.label !== "string" || !item.label.trim()) return null
    const x = Number(item.x)
    const y = Number(item.y)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    if (Math.abs(x) > POSITION_LIMIT || Math.abs(y) > POSITION_LIMIT) return null
    clean.push({ label: item.label, x, y })
  }
  return clean
}

export function soundStackStore(stacks) {
  if (!stacks || typeof stacks !== "object" || Array.isArray(stacks)) return false
  const piles = stacks.piles
  return Boolean(piles && typeof piles === "object" && !Array.isArray(piles))
}

export function anyCardInView(cards, panX, panY, zoom, viewW, viewH, margin = 8) {
  const scale = zoom || 1
  for (const card of cards) {
    if (!card) continue
    const left = panX + card.x * scale
    const top = panY + card.y * scale
    const right = left + card.w * scale
    const bottom = top + card.h * scale
    if (right > margin && left < viewW - margin && bottom > margin && top < viewH - margin) return true
  }
  return false
}

export function fitView(cards, viewW, viewH) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const card of cards) {
    if (!card) continue
    minX = Math.min(minX, card.x)
    minY = Math.min(minY, card.y)
    maxX = Math.max(maxX, card.x + card.w)
    maxY = Math.max(maxY, card.y + card.h)
  }
  if (!Number.isFinite(minX)) return { zoom: 1, panX: 0, panY: 0 }
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  const availW = Math.max(80, viewW - 96)
  const availH = Math.max(80, viewH - 96)
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.min(availW / width, availH / height, 1)))
  return {
    zoom,
    panX: (viewW - width * zoom) / 2 - minX * zoom,
    panY: (viewH - height * zoom) / 2 - minY * zoom,
  }
}

export function zoomAbout(state, originX, originY, factor) {
  const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, state.zoom * factor))
  const worldX = (originX - state.panX) / state.zoom
  const worldY = (originY - state.panY) / state.zoom
  return {
    zoom: next,
    panX: originX - worldX * next,
    panY: originY - worldY * next,
  }
}
