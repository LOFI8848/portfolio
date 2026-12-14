import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

let seed = 20261125
function rnd() {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

export function makeFloorTexture() {
  const size = 512
  const [c, g] = canvas(size, size)
  g.fillStyle = '#9e9789'
  g.fillRect(0, 0, size, size)

  const grit = ['#8d8375', '#bdb4a2', '#7d7365', '#b0a692', '#6f665a', '#99907e']
  for (let i = 0; i < 6200; i++) {
    const x = rnd() * size
    const y = rnd() * size
    const r = 0.6 + rnd() * 2.6
    g.fillStyle = grit[Math.floor(rnd() * grit.length)]
    g.globalAlpha = 0.3 + rnd() * 0.5
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }

  g.globalAlpha = 1
  for (let i = 0; i < 36; i++) {
    const x = rnd() * size
    const y = rnd() * size
    const r = 30 + rnd() * 80
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    grd.addColorStop(0, 'rgba(84,84,76,0.06)')
    grd.addColorStop(1, 'rgba(84,84,76,0)')
    g.fillStyle = grd
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(7, 6)
  t.anisotropy = 8
  return t
}

export function makeWallTexture() {
  const w = 256
  const h = 256
  const [c, g] = canvas(w, h)
  g.fillStyle = '#d6ccb8'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rnd() > 0.5 ? '#d2c8b4' : '#e6dfd0'
    g.globalAlpha = 0.25
    g.fillRect(rnd() * w, rnd() * h, 2, 2)
  }
  g.globalAlpha = 1
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(4, 2)
  return t
}

const CN = '"PingFang SC", "Microsoft YaHei", "Source Han Sans SC", sans-serif'

export function makeSignTexture(stall) {
  const [c, g] = canvas(600, 132)
  g.fillStyle = mixHex(stall.accent, '#332a22', 0.18)
  g.fillRect(0, 0, 600, 132)
  g.fillStyle = 'rgba(255,255,255,0.14)'
  g.fillRect(0, 0, 600, 10)

  g.fillStyle = '#fffaf2'
  g.font = `600 56px ${CN}`
  g.textBaseline = 'middle'
  g.fillText(stall.name, 34, 70)

  g.fillStyle = 'rgba(255,248,236,0.72)'
  g.font = `500 26px ${CN}`
  g.textAlign = 'right'
  g.fillText(stall.code, 566, 52)
  g.font = `400 20px ${CN}`
  g.fillText('东苑 · 3F', 566, 84)

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function makeMenuTexture(stall) {
  const W = 560
  const H = 260
  const [c, g] = canvas(W, H)
  g.fillStyle = '#fdf8ee'
  g.fillRect(0, 0, W, H)

  g.fillStyle = stall.accent
  g.fillRect(0, 0, W, 46)
  g.fillStyle = '#fff8ec'
  g.font = `600 24px ${CN}`
  g.textBaseline = 'middle'
  g.fillText('今日菜单 · 明档现做', 22, 24)

  const rows = stall.menu.slice(0, 4)
  const startY = 74
  const gap = 44
  rows.forEach((m, i) => {
    const y = startY + i * gap
    g.fillStyle = '#3b3630'
    g.font = `500 23px ${CN}`
    g.textAlign = 'left'
    g.fillText(m.name, 22, y)

    if (m.tag) {
      g.fillStyle = stall.accent
      g.globalAlpha = 0.12
      g.fillRect(22 + m.name.length * 23 + 10, y - 13, 46, 26)
      g.globalAlpha = 1
      g.fillStyle = stall.accent
      g.font = `500 15px ${CN}`
      g.fillText(m.tag, 22 + m.name.length * 23 + 18, y + 1)
    }

    if (i < rows.length - 1) {
      g.strokeStyle = 'rgba(90,80,66,0.14)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(22, y + 23)
      g.lineTo(W - 22, y + 23)
      g.stroke()
    }

    g.fillStyle = stall.accent
    g.font = `600 24px ${CN}`
    g.textAlign = 'right'
    g.fillText(`¥${m.price}${m.unit || ''}`, W - 22, y)
  })

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function makePlantTexture() {
  const [c, g] = canvas(128, 128)
  g.fillStyle = '#3d6b3a'
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rnd() > 0.5 ? '#4f7f45' : '#325a30'
    g.globalAlpha = 0.8
    g.beginPath()
    g.ellipse(64 + (rnd() - 0.5) * 90, 64 + (rnd() - 0.5) * 100, 8 + rnd() * 12, 4 + rnd() * 6, rnd() * 3.14, 0, Math.PI * 2)
    g.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

export function makeWallLogo() {
  const W = 1024
  const H = 340
  const [c, g] = canvas(W, H)
  g.fillStyle = '#2f3a32'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(232,214,180,0.45)'
  g.lineWidth = 3
  g.strokeRect(18, 18, W - 36, H - 36)

  g.fillStyle = '#f3e7cf'
  g.font = `600 132px ${CN}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('东 苑 食 堂', W / 2, 142)

  g.fillStyle = 'rgba(232,214,180,0.74)'
  g.font = `400 44px ${CN}`
  g.fillText('三 餐 · 四 季 · 烟 火 气', W / 2, 246)

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

function mixHex(a, b, t) {
  const pa = a.replace('#', '')
  const pb = b.replace('#', '')
  const ca = [0, 2, 4].map((i) => parseInt(pa.substr(i, 2), 16))
  const cb = [0, 2, 4].map((i) => parseInt(pb.substr(i, 2), 16))
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * t))
  return `rgb(${out[0]},${out[1]},${out[2]})`
}

export function mutedAccent(accent) {
  return mixHex(accent, '#3a3026', 0.16)
}

export function makeMarkerTexture(accent) {
  const W = 256
  const H = 160
  const [c, g] = canvas(W, H)
  const r = 14
  g.strokeStyle = accent
  g.lineWidth = 5
  g.lineJoin = 'round'
  g.globalAlpha = 0.85
  g.beginPath()
  g.moveTo(r + 8, 8)
  g.lineTo(W - r - 8, 8)
  g.quadraticCurveTo(W - 8, 8, W - 8, r + 8)
  g.lineTo(W - 8, H - r - 8)
  g.quadraticCurveTo(W - 8, H - 8, W - r - 8, H - 8)
  g.lineTo(r + 8, H - 8)
  g.quadraticCurveTo(8, H - 8, 8, H - r - 8)
  g.lineTo(8, r + 8)
  g.quadraticCurveTo(8, 8, r + 8, 8)
  g.closePath()
  g.stroke()

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function makeHangSign(title, sub) {
  const W = 512
  const H = 168
  const [c, g] = canvas(W, H)
  g.fillStyle = '#221d19'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(226,206,172,0.28)'
  g.lineWidth = 2
  g.strokeRect(8, 8, W - 16, H - 16)

  g.fillStyle = '#f4e8d2'
  g.font = `600 58px ${CN}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(title, W / 2, 66)

  g.fillStyle = 'rgba(226,206,172,0.62)'
  g.font = `400 28px ${CN}`
  g.fillText(sub, W / 2, 120)

  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function makeTileTexture() {
  const size = 256
  const cell = 64
  const [c, g] = canvas(size, size)
  g.fillStyle = '#cbc5b8'
  g.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const v = 222 + Math.round(rnd() * 16)
      g.fillStyle = 'rgb(' + v + ',' + (v - 5) + ',' + (v - 13) + ')'
      g.fillRect(x + 2, y + 2, cell - 4, cell - 4)
      g.fillStyle = 'rgba(255,255,255,0.4)'
      g.fillRect(x + 3, y + 3, cell - 6, 2)
    }
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(4, 2)
  return t
}

export function makeFloorShade() {
  const size = 256
  const [c, g] = canvas(size, size)
  g.clearRect(0, 0, size, size)
  const edge = 0.42
  const grads = [
    [0, 0, size, 0],
    [size, 0, size, size],
    [size, size, 0, size],
    [0, size, 0, 0],
  ]
  grads.forEach(function (v) {
    const grd = g.createLinearGradient(v[0], v[1], v[2], v[3])
    grd.addColorStop(0, 'rgba(24,17,11,' + edge + ')')
    grd.addColorStop(0.22, 'rgba(24,17,11,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, size, size)
  })
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
