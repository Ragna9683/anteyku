export function initFlavorsVideo() {
  const video = document.querySelector('[data-flavors-video]')
  const toggle = document.querySelector('[data-flavors-toggle]')
  const label = toggle?.querySelector('[data-flavors-label]')
  if (!video || !label || typeof video.play !== 'function' || video.error) return

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let inView = !('IntersectionObserver' in window)
  let manualPlayback
  let blocked = false
  let unavailable = false

  video.muted = true
  video.controls = false

  function updateToggle() {
    const playing = !video.paused && !video.ended
    toggle.toggleAttribute('data-playing', playing)
    label.textContent = playing ? 'Wstrzymaj wideo' : 'Odtwórz wideo'
  }

  function updatePlayback() {
    const wantsPlayback = manualPlayback ?? !reducedMotion.matches
    if (!inView || document.hidden || !wantsPlayback) {
      if (!video.paused) video.pause()
      return
    }
    if (blocked || unavailable || !video.paused) return

    video.play()?.catch((error) => {
      if (error.name !== 'AbortError') blocked = true
      updateToggle()
    })
  }

  toggle.addEventListener('click', () => {
    manualPlayback = video.paused
    blocked = false
    if (manualPlayback && !inView) video.scrollIntoView({ block: 'nearest' })
    updatePlayback()
  })

  for (const event of ['play', 'pause', 'ended']) {
    video.addEventListener(event, updateToggle)
  }

  video.addEventListener('error', () => {
    unavailable = true
    toggle.hidden = true
    video.pause()
  }, { capture: true })
  document.addEventListener('visibilitychange', updatePlayback)
  reducedMotion.addEventListener('change', updatePlayback)

  if (!inView) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .12
      updatePlayback()
    }, { threshold: .12 })
    observer.observe(video)
  }

  updateToggle()
  toggle.hidden = false
  updatePlayback()
}
