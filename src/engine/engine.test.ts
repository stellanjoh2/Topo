import assert from 'node:assert/strict'
import { buildContours, extractContours } from './contours'
import { processField } from './field'
import { fieldMapper } from './map'
import { simplifyPolyline, smoothPolyline } from './polish'
import { contoursToSvg } from './svg'

function finite(xs: Float32Array, ys: Float32Array) {
  for (let i = 0; i < xs.length; i++) {
    assert.equal(Number.isFinite(xs[i]), true)
    assert.equal(Number.isFinite(ys[i]), true)
  }
}

function verticalCliff() {
  const cols = 32
  const rows = 16
  const field = new Float32Array(cols * rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) field[y * cols + x] = x < 16 ? 0 : 1
  }
  const lines = extractContours(field, cols, rows, 0.5)
  assert.equal(lines.length, 1)
  const line = lines[0]
  assert.equal(line.closed, false)
  assert.ok(line.xs.length > 10)
  for (let i = 0; i < line.xs.length; i++) assert.ok(Math.abs(line.xs[i] - 15.5) < 0.05)
  let minY = Infinity
  let maxY = -Infinity
  for (let i = 0; i < line.ys.length; i++) {
    minY = Math.min(minY, line.ys[i])
    maxY = Math.max(maxY, line.ys[i])
  }
  assert.ok(minY < 0.05)
  assert.ok(maxY > rows - 1.05)
}

function horizontalCliff() {
  const cols = 16
  const rows = 32
  const field = new Float32Array(cols * rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) field[y * cols + x] = y < 8 ? 0 : 1
  }
  const lines = extractContours(field, cols, rows, 0.5)
  assert.equal(lines.length, 1)
  assert.equal(lines[0].closed, false)
  for (let i = 0; i < lines[0].ys.length; i++) assert.ok(Math.abs(lines[0].ys[i] - 7.5) < 0.05)
}

function gaussianRings() {
  const cols = 48
  const rows = 48
  const field = new Float32Array(cols * rows)
  const cx = (cols - 1) / 2
  const cy = (rows - 1) / 2
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dx = (x - cx) / cx
      const dy = (y - cy) / cy
      field[y * cols + x] = Math.exp(-(dx * dx + dy * dy) * 2.4)
    }
  }
  const lines = buildContours(field, cols, rows, 8, 0, 2)
  const closed = lines.filter((line) => line.closed)
  assert.ok(closed.length >= 3)
  for (const line of lines) finite(line.xs, line.ys)
  const at = (phase: number) => {
    const set = buildContours(field, cols, rows, 8, phase, 0)
    let sum = 0
    for (const line of set) for (let i = 0; i < line.xs.length; i++) sum += line.xs[i] + line.ys[i]
    return sum
  }
  assert.notEqual(at(0), at(0.37))
}

function emptyField() {
  const field = new Float32Array(20 * 12)
  assert.equal(extractContours(field, 20, 12, 0.5).length, 0)
}

function smoothingPinsEnds() {
  const line = {
    xs: Float32Array.of(0, 0, 3),
    ys: Float32Array.of(0, 2, 0),
    closed: false,
  }
  const smoothed = smoothPolyline(line, 1)
  assert.equal(smoothed.xs[0], 0)
  assert.equal(smoothed.ys[0], 0)
  assert.equal(smoothed.xs[2], 3)
  assert.equal(smoothed.ys[2], 0)
  assert.ok(smoothed.ys[1] < 2)
}

function smoothingPullsCorners() {
  const line = {
    xs: Float32Array.of(0, 1, 1, 0),
    ys: Float32Array.of(0, 0, 1, 1),
    closed: true,
  }
  const smoothed = smoothPolyline(line, 1)
  assert.ok(smoothed.xs[0] > 0 && smoothed.ys[0] > 0)
}

function simplifyStraightLine() {
  const line = {
    xs: Float32Array.of(0, 1, 2, 3, 4),
    ys: Float32Array.of(0, 0.01, 0, -0.01, 0),
    closed: false,
  }
  const simple = simplifyPolyline(line, 0.1)
  assert.equal(simple.xs.length, 2)
  assert.equal(simple.xs[0], 0)
  assert.equal(simple.xs[1], 4)
}

function fieldGradeAndBlur() {
  const cols = 32
  const rows = 32
  const raw = new Float32Array(cols * rows)
  raw.fill(0.25)
  raw[16 * cols + 16] = 1
  const blurred = processField(raw, cols, rows, {
    brightness: 0,
    contrast: 1,
    gamma: 1,
    blur: 10,
    invert: false,
  })
  assert.ok(blurred[16 * cols + 16] < 1)
  assert.ok(blurred[16 * cols + 16] > blurred[16 * cols + 14])
  for (let i = 0; i < blurred.length; i++) {
    assert.ok(blurred[i] >= 0 && blurred[i] <= 1)
  }
  const inverted = processField(raw, cols, rows, {
    brightness: 0,
    contrast: 1,
    gamma: 1,
    blur: 0,
    invert: true,
  })
  assert.ok(Math.abs(inverted[0] - 0.75) < 1e-5)
  assert.ok(Math.abs(inverted[16 * cols + 16]) < 1e-5)
}

function mapperAndSvg() {
  const map = fieldMapper(2, 2, 100, 100)
  const origin = { x: map.x(0), y: map.y(0) }
  assert.ok(Math.abs(origin.x - 25) < 1e-6)
  assert.ok(Math.abs(origin.y - 25) < 1e-6)
  const line = {
    xs: Float32Array.of(0, 1),
    ys: Float32Array.of(0, 1),
    closed: false,
    threshold: 0.5,
    alpha: 1,
  }
  const svg = contoursToSvg([line], 2, 2, 100, 80, '#111111', '#eeeeee', 1.5)
  assert.ok(svg.includes('viewBox="0 0 100 80"'))
  assert.ok(svg.includes('fill="#eeeeee"'))
  assert.ok(svg.includes('<path d="M'))
  assert.ok(svg.includes('data-elevation="0.5000"'))
  assert.ok(!svg.includes('<image'))
}

function sourceColorsStayWithTheImage() {
  const line = {
    xs: Float32Array.of(0, 1),
    ys: Float32Array.of(0, 1),
    closed: false,
    threshold: 0.5,
    alpha: 1,
  }
  const svg = contoursToSvg(
    [line],
    2,
    2,
    100,
    80,
    '#111111',
    '#eeeeee',
    1.5,
    'data:image/png;base64,aaaa',
  )
  const map = fieldMapper(2, 2, 100, 80)
  assert.ok(svg.includes('patternUnits="userSpaceOnUse"'))
  assert.ok(svg.includes('stroke="url(#source-color)"'))
  assert.ok(svg.includes('href="data:image/png;base64,aaaa"'))
  assert.ok(svg.includes(`x="${map.image.x}"`))
  assert.ok(svg.includes(`y="${map.image.y}"`))
  assert.equal(svg.includes('stroke="#111111"'), false)
}

verticalCliff()
horizontalCliff()
gaussianRings()
emptyField()
smoothingPinsEnds()
smoothingPullsCorners()
simplifyStraightLine()
fieldGradeAndBlur()
mapperAndSvg()
sourceColorsStayWithTheImage()
console.log('engine tests passed')
