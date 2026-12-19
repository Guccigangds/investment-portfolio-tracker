export interface Trade {
  id: string
  symbol: string
  side: 'buy' | 'sell'
  volume: number
  openPrice: number
  closePrice: number
  /** Broker server time, held as if it were UTC so it never shifts with the viewer's timezone. */
  openTime: number
  closeTime: number
  commission: number
  swap: number
  /** Price profit only, before commission and swap. */
  profit: number
}

/** Anything that moved the balance without being a trade: deposits, withdrawals, fees. */
export interface CashFlow {
  time: number
  amount: number
}

export interface Report {
  /** Account currency, e.g. "USD". Null when the report does not say. */
  currency: string | null
  /** Closed positions, oldest close first. */
  trades: Trade[]
  cashFlows: CashFlow[]
  /** Balance before the first deal. Null when the report has no deals list. */
  startBalance: number | null
  /** Balance after the last deal, as MT5 states it. */
  endBalance: number | null
}
