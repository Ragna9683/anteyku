import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createNightShift } from './night-shift.js'

const homeAngle = -.1
const firstAngle = -.95
const stepAngle = Math.PI / 6

function makeContactShadow() {
  const source = document.createElement('canvas')
  source.width = source.height = 128
  const context = source.getContext('2d')
  const falloff = context.createRadialGradient(64, 64, 2, 64, 64, 63)
  falloff.addColorStop(0, 'rgba(64, 29, 24, .45)')
  falloff.addColorStop(.34, 'rgba(64, 29, 24, .29)')
  falloff.addColorStop(.68, 'rgba(71, 39, 25, .13)')
  falloff.addColorStop(1, 'rgba(83, 42, 32, 0)')
  context.fillStyle = falloff
  context.fillRect(0, 0, 128, 128)

  const texture = new THREE.CanvasTexture(source)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  })
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.35), material)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(.36, -1.41, -.08)
  return shadow
}

function createView(stage, control, hint) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06

  const scene = new THREE.Scene()
  const environment = new RoomEnvironment()
  const illumination = new THREE.PMREMGenerator(renderer)
  scene.environment = illumination.fromScene(environment, .095).texture
  scene.environmentIntensity = .52
  environment.dispose()
  illumination.dispose()

  const key = new THREE.DirectionalLight(0xffe6c6, 2.6)
  key.position.set(-3.6, 5.4, 3.3)
  const fill = new THREE.DirectionalLight(0xd0d8ef, .54)
  fill.position.set(2, .9, 3.5)
  const edge = new THREE.DirectionalLight(0xffc4a6, 1.65)
  edge.position.set(3, 3, -4.4)
  scene.add(key, fill, edge, makeContactShadow())

  const product = createNightShift()
  const mount = new THREE.Group()
  mount.rotation.z = -.16
  mount.rotation.x = -.06
  mount.add(product)
  scene.add(mount)

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 30)
  camera.position.set(0, 1.54, 6.65)
  camera.lookAt(0, -.04, 0)

  let angle = reduced.matches ? homeAngle : firstAngle
  let destination = angle
  let rate = 0
  let drag = null
  let ignoreClick = 0
  let frame = 0
  let lastPaint = 0
  let entranceStart = null
  let wasHandled = false

  function draw() {
    product.rotation.y = angle
    renderer.render(scene, camera)
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect()
    if (width < 1 || height < 1) return
    const aspect = width / height
    const verticalSpan = Math.max(3.22, 2.07 / aspect)
    camera.left = verticalSpan * aspect / -2
    camera.right = -camera.left
    camera.top = verticalSpan / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    draw()
  }

  function tick(time) {
    frame = 0
    const seconds = lastPaint ? Math.min((time - lastPaint) / 1000, .04) : .016
    lastPaint = time

    if (entranceStart !== null) {
      const progress = Math.min((time - entranceStart) / 1250, 1)
      const settled = 1 - (1 - progress) ** 4
      angle = THREE.MathUtils.lerp(firstAngle, homeAngle, settled)
      mount.position.y = .16 * (1 - settled)
      destination = angle
      if (progress === 1) entranceStart = null
    } else if (rate) {
      angle += rate * seconds
      rate *= Math.exp(-seconds * 7.6)
      if (Math.abs(rate) < .027) rate = 0
      destination = angle
    } else {
      angle = THREE.MathUtils.damp(angle, destination, 12.5, seconds)
      if (Math.abs(angle - destination) < .0006) angle = destination
    }

    draw()
    if (entranceStart !== null || rate || angle !== destination) requestFrame()
    else lastPaint = 0
  }

  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function interrupt() {
    wasHandled = true
    entranceStart = null
    rate = 0
    mount.position.y = 0
    destination = angle
  }

  function turn(delta) {
    const next = destination + delta
    interrupt()
    destination = next
    if (reduced.matches) angle = destination
    requestFrame()
  }

  function stopDrag(event) {
    if (drag?.id !== event.pointerId) return
    if (drag.moving) {
      ignoreClick = performance.now() + 320
      if (event.type === 'pointerup' && !reduced.matches && event.timeStamp - drag.lastMove < 95) rate = drag.rate
    }
    drag = null
    requestFrame()
  }

  control.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return
    drag = {
      id: event.pointerId, touch: event.pointerType === 'touch', x: event.clientX, y: event.clientY,
      lastMove: event.timeStamp, rate: 0, moving: false,
    }
  })

  control.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moving) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
      if (drag.touch && Math.abs(dy) > Math.abs(dx)) {
        drag = null
        return
      }
      interrupt()
      control.setPointerCapture(event.pointerId)
      drag.moving = true
    }

    const sensitivity = 2 * Math.PI / Math.max(270, stage.clientWidth * .86)
    const rotation = dx * sensitivity
    const seconds = Math.max(.009, (event.timeStamp - drag.lastMove) / 1000)
    const instantRate = THREE.MathUtils.clamp(rotation / seconds, -6.2, 6.2)
    drag.rate = THREE.MathUtils.lerp(drag.rate, instantRate, .56)
    drag.x = event.clientX
    drag.lastMove = event.timeStamp
    angle += rotation
    destination = angle
    requestFrame()
  })

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    control.addEventListener(event, stopDrag)
  }

  control.addEventListener('click', (event) => {
    if (event.detail && performance.now() < ignoreClick) return
    turn(stepAngle)
  })

  control.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') turn(-stepAngle)
    else if (event.key === 'ArrowRight') turn(stepAngle)
    else if (event.key === 'Home') turn(homeAngle - destination)
    else return
    event.preventDefault()
  })

  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  control.append(canvas)
  resize()
  control.hidden = false
  hint.hidden = false
  stage.setAttribute('data-coffee-ready', '')

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    stage.removeAttribute('data-coffee-ready')
    control.hidden = true
    hint.hidden = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    resize()
    stage.setAttribute('data-coffee-ready', '')
    control.hidden = false
    hint.hidden = false
  })

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage)
  else window.addEventListener('resize', resize, { passive: true })

  if (reduced.matches) return
  const enter = () => {
    if (wasHandled || reduced.matches) return
    entranceStart = performance.now()
    requestFrame()
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return
      observer.disconnect()
      enter()
    }, { threshold: .26 })
    observer.observe(stage)
  } else enter()
}

export function initCoffee() {
  const stage = document.querySelector('[data-coffee-stage]')
  const control = stage?.querySelector('.coffee__turn')
  const hint = document.getElementById('coffee-drag-hint')
  if (!stage || !control || !hint) return

  const connect = () => {
    try {
      createView(stage, control, hint)
    } catch {
      // The image and the product notes remain available when WebGL cannot start.
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return
      observer.disconnect()
      connect()
    }, { rootMargin: '235px' })
    observer.observe(stage)
  } else connect()
}
