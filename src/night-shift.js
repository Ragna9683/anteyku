import * as THREE from 'three'

const oxblood = '#891a2a'

function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function canvasMap(width, height, paint, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  paint(ctx, width, height)
  const map = new THREE.CanvasTexture(canvas)
  if (color) map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function fineGrain(seed, repeatX, repeatY) {
  const next = random(seed)
  const map = canvasMap(128, 128, (ctx, width, height) => {
    const image = ctx.createImageData(width, height)
    for (let pixel = 0; pixel < image.data.length; pixel += 4) {
      const value = 100 + Math.floor(next() * 57)
      image.data.set([value, value, value, 255], pixel)
    }
    ctx.putImageData(image, 0, 0)
  }, false)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(repeatX, repeatY)
  return map
}

function imprint(ctx, x, y, width, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(width / 650, width / 650)
  ctx.fillStyle = color
  ctx.font = 'bold 146px Georgia, serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const word = 'ANTEYKU'
  const widthUsed = ctx.measureText(word).width
  ctx.transform(650 / widthUsed, 0, -0.07, 1, 0, 0)
  ctx.fillText(word, 0, 0)
  // The paint trails start on the lower serifs, leaving the letter shapes readable.
  for (const [letterIndex, offset, drop, weight] of [[0, 25, 48, 6], [3, 45, 27, 4], [5, 28, 66, 7]]) {
    const at = ctx.measureText(word.slice(0, letterIndex)).width + offset
    ctx.beginPath()
    ctx.moveTo(at - weight, -7)
    ctx.bezierCurveTo(at - weight, 9, at - 2, drop * 0.74, at - 3, drop - 7)
    ctx.bezierCurveTo(at - 5, drop + 6, at + 7, drop + 7, at + 5, drop - 6)
    ctx.bezierCurveTo(at + 1, drop * 0.62, at + weight, 8, at + weight, -7)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function printTracking(ctx, text, x, y, gap) {
  const widths = Array.from(text, (char) => ctx.measureText(char).width)
  let at = x - (widths.reduce((total, width) => total + width, 0) + gap * (text.length - 1)) / 2
  ctx.textAlign = 'left'
  Array.from(text).forEach((char, index) => {
    ctx.fillText(char, at, y)
    at += widths[index] + gap
  })
}

function cupPrint() {
  return canvasMap(2048, 1024, (ctx, width, height) => {
    const paper = ctx.createLinearGradient(0, 0, 0, height)
    paper.addColorStop(0, '#f8e9d2')
    paper.addColorStop(.53, '#f2e2c6')
    paper.addColorStop(1, '#e9d6b7')
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, width, height)

    const next = random(762)
    for (let index = 0; index < 10000; index++) {
      ctx.fillStyle = next() > .56 ? '#fff3d535' : '#83664429'
      const grain = .5 + next() * 2.3
      ctx.fillRect(next() * width, next() * height, grain * (1 + next()), grain)
    }

    imprint(ctx, 700, 508, 648, oxblood)
    ctx.fillStyle = '#582d29'
    ctx.font = '600 30px Georgia, serif'
    printTracking(ctx, 'NOCNA ZMIANA', 1024, 624, 6)
    ctx.font = '19px Georgia, serif'
    printTracking(ctx, 'LATTE Z CZARNYM SEZAMEM', 1024, 674, 3.7)

    ctx.fillStyle = '#87574789'
    ctx.fillRect(0, 18, 3, height - 36)
    ctx.fillRect(width - 2, 18, 2, height - 36)
  })
}

function revolved(profile, material, segments = 128) {
  const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y))
  const geometry = new THREE.LatheGeometry(points, segments)
  const floor = Math.min(...points.map(({ y }) => y))
  const ceiling = Math.max(...points.map(({ y }) => y))
  const positions = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index++) {
    uv.setY(index, (positions.getY(index) - floor) / (ceiling - floor))
  }
  const item = new THREE.Mesh(geometry, material)
  item.rotation.y = Math.PI
  return item
}

function band(radius, width, y, material) {
  const item = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 12, 128), material)
  item.position.y = y
  item.rotation.x = Math.PI / 2
  return item
}

function oval(width, depth, thickness, x, y, z, material) {
  const item = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), material)
  item.position.set(x, y, z)
  item.scale.set(width, thickness, depth)
  return item
}

function standard(color, roughness, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

export function createNightShift() {
  const model = new THREE.Group()
  model.name = 'Night Shift / black sesame latte'
  const paper = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cupPrint(),
    bumpMap: fineGrain(34, 6, 4),
    bumpScale: 0.018,
    roughness: 0.87,
  })
  const graphite = new THREE.MeshPhysicalMaterial({
    color: '#211d20', roughness: 0.38, clearcoat: 0.22, clearcoatRoughness: 0.45,
  })
  const warmGraphite = standard('#33292a', 0.4)
  const paperRim = standard('#d2b890', 0.9)
  const lidRecess = standard('#0b0809', 0.65)

  const cup = revolved([
    [0, -1.29], [.402, -1.29], [.455, -1.28], [.473, -1.247], [.482, -1.185],
    [.505, -.96], [.557, -.46], [.606, .02], [.651, .46], [.697, .914], [.707, .97],
    [.727, .989], [.729, 1.017], [.715, 1.04], [.01, 1.04],
  ], paper)
  cup.name = 'Tapered paper and printed wordmark'
  const lid = revolved([
    [0, .99], [.709, .99], [.751, 1.009], [.769, 1.036], [.77, 1.078], [.758, 1.104],
    [.726, 1.123], [.686, 1.124], [.654, 1.182], [.634, 1.229], [.611, 1.251],
    [.577, 1.252], [.555, 1.239], [.537, 1.199], [.512, 1.18], [.444, 1.172],
    [.253, 1.177], [0, 1.181],
  ], graphite)
  lid.name = 'Molded sip lid'
  const rolledLip = band(.739, .019, 1.055, warmGraphite)
  const bottomCurl = band(.468, .014, -1.243, paperRim)
  const sip = oval(.103, .061, .024, 0, 1.235, .487, warmGraphite)
  const slit = oval(.071, .035, .012, 0, 1.258, .504, lidRecess)
  const vent = oval(.019, .015, .005, 0, 1.181, -.2, lidRecess)
  model.add(cup, bottomCurl, lid, rolledLip, sip, slit, vent)
  return model
}
