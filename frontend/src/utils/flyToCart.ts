const activeFlyers = new WeakMap<HTMLElement, { el: HTMLElement; anim: Animation }>()

/**
 * Animates a clone of the product card image flying smoothly into the floating cart button,
 * then dispatches `dfl:cart-impact` so the cart button can play its bounce & glow effect.
 */
export function flyToCart(triggerEl: HTMLElement | null): void {
  if (typeof window === 'undefined' || !triggerEl) return

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (prefersReducedMotion) {
    window.dispatchEvent(new CustomEvent('dfl:cart-impact'))
    return
  }

  const cartTarget = document.querySelector<HTMLElement>('[data-floating-cart-target="true"]')
  const card = triggerEl.closest<HTMLElement>('.product-card') || triggerEl.closest<HTMLElement>('.product-image')
  if (!cartTarget || !card) {
    window.dispatchEvent(new CustomEvent('dfl:cart-impact'))
    return
  }

  const imageContainer = card.querySelector<HTMLElement>('.product-image') || card
  const sourceImg = imageContainer.querySelector<HTMLImageElement>('img')
  const sourceNode: HTMLElement = sourceImg || imageContainer

  const startRect = sourceNode.getBoundingClientRect()
  const targetRect = cartTarget.getBoundingClientRect()

  if (startRect.width === 0 || startRect.height === 0 || targetRect.width === 0) {
    window.dispatchEvent(new CustomEvent('dfl:cart-impact'))
    return
  }

  // Cancel any in-flight animation from the same card to prevent duplicates on rapid clicks
  const existing = activeFlyers.get(card)
  if (existing) {
    existing.anim.cancel()
    existing.el.remove()
    activeFlyers.delete(card)
  }

  let clone: HTMLElement
  if (sourceImg && sourceImg.src) {
    const imgClone = document.createElement('img')
    imgClone.src = sourceImg.currentSrc || sourceImg.src
    imgClone.alt = ''
    imgClone.setAttribute('aria-hidden', 'true')
    clone = imgClone
  } else {
    const boxClone = document.createElement('div')
    boxClone.setAttribute('aria-hidden', 'true')
    boxClone.style.background = 'rgba(35, 139, 50, 0.16)'
    boxClone.style.border = '2px solid #238b32'
    clone = boxClone
  }

  Object.assign(clone.style, {
    position: 'fixed',
    left: `${startRect.left}px`,
    top: `${startRect.top}px`,
    width: `${startRect.width}px`,
    height: `${startRect.height}px`,
    objectFit: 'contain',
    borderRadius: '14px',
    pointerEvents: 'none',
    zIndex: '2000',
    margin: '0',
    padding: '0',
    willChange: 'transform, opacity',
    filter: 'drop-shadow(0 10px 24px rgba(6, 75, 53, 0.24))',
  })

  document.body.appendChild(clone)

  const dx = targetRect.left + targetRect.width / 2 - (startRect.left + startRect.width / 2)
  const dy = targetRect.top + targetRect.height / 2 - (startRect.top + startRect.height / 2)

  const anim = clone.animate(
    [
      {
        transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
        opacity: 1,
        offset: 0,
      },
      {
        transform: `translate3d(${dx * 0.32}px, ${dy * 0.22 - 28}px, 0) scale(0.78) rotate(-8deg)`,
        opacity: 0.96,
        offset: 0.35,
      },
      {
        transform: `translate3d(${dx * 0.86}px, ${dy * 0.84}px, 0) scale(0.36) rotate(10deg)`,
        opacity: 0.88,
        offset: 0.8,
      },
      {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.18) rotate(14deg)`,
        opacity: 0.15,
        offset: 1,
      },
    ],
    {
      duration: 600,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  )

  activeFlyers.set(card, { el: clone, anim })

  const cleanup = (triggerImpact: boolean) => {
    const current = activeFlyers.get(card)
    if (current && current.el === clone) {
      activeFlyers.delete(card)
    }
    clone.remove()
    if (triggerImpact) {
      window.dispatchEvent(new CustomEvent('dfl:cart-impact'))
    }
  }

  anim.onfinish = () => cleanup(true)
  anim.oncancel = () => cleanup(false)
}

