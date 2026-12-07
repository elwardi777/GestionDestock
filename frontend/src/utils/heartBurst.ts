const activeBursts = new WeakMap<HTMLElement, { els: HTMLElement[]; anims: Animation[] }>()

const PARTICLE_COLORS = ['#ef4444', '#dc2626', '#fb7185', '#f43f5e', '#fda4af']

/**
 * Spawns a brief radial burst of tiny red and pink particles around the favorite heart button
 * and cleans up all temporary DOM nodes once the animation completes or is cancelled.
 */
export function spawnHeartParticles(buttonEl: HTMLElement | null): void {
  if (typeof window === 'undefined' || !buttonEl) return

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReducedMotion) return

  const rect = buttonEl.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return

  const prev = activeBursts.get(buttonEl)
  if (prev) {
    prev.anims.forEach((a) => a.cancel())
    prev.els.forEach((el) => el.remove())
    activeBursts.delete(buttonEl)
  }

  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const count = 8
  const els: HTMLElement[] = []
  const anims: Animation[] = []

  for (let i = 0; i < count; i++) {
    const particle = document.createElement('span')
    particle.setAttribute('aria-hidden', 'true')
    const size = i % 2 === 0 ? 5 : 4
    const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length]

    Object.assign(particle.style, {
      position: 'fixed',
      left: `${cx - size / 2}px`,
      top: `${cy - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '999px',
      backgroundColor: color,
      pointerEvents: 'none',
      zIndex: '2000',
      willChange: 'transform, opacity',
    })

    document.body.appendChild(particle)
    els.push(particle)

    const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.15 : -0.15)
    const distance = 18 + (i % 3) * 5
    const tx = Math.cos(angle) * distance
    const ty = Math.sin(angle) * distance

    const anim = particle.animate(
      [
        { transform: 'translate3d(0, 0, 0) scale(0.4)', opacity: 1, offset: 0 },
        { transform: `translate3d(${tx * 0.72}px, ${ty * 0.72}px, 0) scale(1.15)`, opacity: 0.95, offset: 0.45 },
        { transform: `translate3d(${tx}px, ${ty}px, 0) scale(0)`, opacity: 0, offset: 1 },
      ],
      {
        duration: 480,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    )

    const removeParticle = () => particle.remove()
    anim.onfinish = removeParticle
    anim.oncancel = removeParticle
    anims.push(anim)
  }

  activeBursts.set(buttonEl, { els, anims })
}

