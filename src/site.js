import { initCoffee } from './coffee.js'
import { initFlavorsVideo } from './flavors-video.js'
import { initMenu } from './menu.js'

initMenu()
initCoffee()
initFlavorsVideo()

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const opening = document.querySelector('.opening')
let height = opening.offsetHeight
let frame = 0

function paintOpening() {
  frame = 0
  const distance = window.scrollY
  if (distance > height || reduced.matches) return
  const offset = Math.min(Math.max(0, distance) * .15, height * .095)
  opening.style.setProperty('--hero-offset', offset.toFixed(1) + 'px')
}

function queueOpening() {
  if (frame || reduced.matches || window.scrollY > height) return
  frame = requestAnimationFrame(paintOpening)
}

window.addEventListener('scroll', queueOpening, { passive: true })
window.addEventListener('resize', () => {
  height = opening.offsetHeight
  queueOpening()
}, { passive: true })
reduced.addEventListener('change', queueOpening)
window.addEventListener('pageshow', queueOpening)

if ('IntersectionObserver' in window && !reduced.matches) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('has-entered')
      reveal.unobserve(entry.target)
    }
  }, { threshold: .12 })

  document.querySelectorAll('[data-reveal]').forEach((element) => reveal.observe(element))
}
