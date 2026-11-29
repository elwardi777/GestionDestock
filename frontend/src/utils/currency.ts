export const formatCurrency = (val: number | null | undefined): string => {
  const num = Number(val ?? 0)
  if (Number.isNaN(num)) return '0.00 DH'
  return `${num.toFixed(2)} DH`
}

