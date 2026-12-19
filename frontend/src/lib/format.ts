const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const date = new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' })

export const formatMoney = (n: number) => money.format(n).replace('-', '−')
export const formatSigned = (n: number) => (n > 0 ? '+' : '') + formatMoney(n)
export const formatPercent = (n: number) => `${(n * 100).toFixed(1)}%`
export const formatTick = (n: number, useCompact: boolean) =>
  (useCompact ? compact.format(n) : n.toLocaleString('en-US')).replace('-', '−')
export const formatDate = (time: number) => date.format(time)
export const signClass = (n: number) => (n > 0 ? 'gain' : n < 0 ? 'loss' : '')
