export function initMenu() {
  const section = document.getElementById('menu')
  if (!section) return

  const buttons = [...section.querySelectorAll('[data-menu-dish]')]
  const photographs = [...section.querySelectorAll('[data-menu-image]')]
  const caption = section.querySelector('[data-menu-caption]')
  let visible = photographs.find((image) => !image.hidden)
  if (!visible || !caption) return

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let requested = visible.dataset.menuImage
  let reveal

  function showSelection(id) {
    buttons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.menuDish === id))
    })
  }

  function showOnly(image) {
    photographs.forEach((photograph) => {
      photograph.hidden = photograph !== image
      photograph.style.removeProperty('z-index')
    })
  }

  async function select(button) {
    const id = button.dataset.menuDish
    const incoming = photographs.find((image) => image.dataset.menuImage === id)
    if (!incoming || requested === id) return

    requested = id
    showSelection(id)
    incoming.loading = 'eager'
    try {
      await incoming.decode()
    } catch {
      if (requested === id) {
        requested = visible.dataset.menuImage
        showSelection(requested)
      }
      return
    }

    if (requested !== id || visible === incoming) return

    reveal?.cancel()
    const previous = visible
    const forward = photographs.indexOf(previous) < photographs.indexOf(incoming)
    visible = incoming
    caption.textContent = button.querySelector('[data-menu-name]').textContent
    showOnly(previous)
    incoming.hidden = false

    if (reducedMotion.matches || !incoming.animate) {
      showOnly(incoming)
      return
    }

    incoming.style.zIndex = '1'
    const animation = incoming.animate(
      [
        { clipPath: forward ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', transform: 'scale(1.06)' },
        { clipPath: 'inset(0 0 0 0)', transform: 'scale(1)' },
      ],
      { duration: 680, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    )
    reveal = animation
    animation.finished.then(() => {
      if (reveal === animation) showOnly(incoming)
    }, () => {})
  }

  buttons.forEach((button) => {
    button.disabled = false
    button.addEventListener('click', () => select(button))
  })
}
