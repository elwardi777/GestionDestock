import React from 'react'

interface PromotionBadgeProps {
  label: string
  tone?: 'sale' | 'warning'
}

const PromotionBadge: React.FC<PromotionBadgeProps> = ({ label, tone = 'sale' }) => {
  return (
    <span
      className="sale-badge"
      style={{
        background: tone === 'sale' ? '#D8422A' : '#D97706',
      }}
    >
      {label}
    </span>
  )
}

export default PromotionBadge
