import React, { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

interface PageTransitionProps {
  children: React.ReactNode
}

/**
 * Wraps route content and triggers a smooth fade + subtle upward entrance
 * whenever the pathname changes.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({ children }) => {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="dfl-page-transition">
      {children}
    </div>
  )
}

interface RevealOnScrollProps {
  children: React.ReactNode
  delayMs?: number
  className?: string
}

/**
 * Reveals its children once when entering the viewport using IntersectionObserver.
 */
export const RevealOnScroll: React.FC<RevealOnScrollProps> = ({
  children,
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`dfl-reveal ${visible ? 'dfl-reveal--visible' : ''} ${className}`.trim()}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  )
}

