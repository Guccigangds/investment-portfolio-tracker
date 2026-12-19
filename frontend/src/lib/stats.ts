import type { Report, Trade } from './types'

/** What the trade really earned: price profit plus commission and swap (both usually negative). */
export const netProfit = (t: Trade) => t.profit + t.commission + t.swap

export interface Point {
  time: number
  /** Running net profit after this trade. */
  value: number
  trade: Trade
}

export interface Stats {
  netProfit: number
  totalTrades: number
  wins: number
  losses: number
  /** 0 to 1. Break-even trades count as neither win nor loss, but do count as trades. */
  winRate: number
  grossProfit: number
  grossLoss: number
  /** Null when there are no losses to divide by. */
  profitFactor: number | null
  averageWin: number | null
  averageLoss: number | null
  costs: number
  maxDrawdown: number
  /** Largest fall as a share of the balance peak. Null when the balance is unknown. */
  maxDrawdownPercent: number | null
  curve: Point[]
}

export function computeStats(report: Report): Stats {
  const { trades } = report
  let total = 0
  let grossProfit = 0
  let grossLoss = 0
  let wins = 0
  let losses = 0
  let costs = 0
  const curve: Point[] = []

  for (const trade of trades) {
    const net = cents(netProfit(trade))
    total = cents(total + net)
    costs += trade.commission + trade.swap
    if (net > 0) {
      wins++
      grossProfit += net
    } else if (net < 0) {
      losses++
      grossLoss -= net
    }
    curve.push({ time: trade.closeTime, value: total, trade })
  }

  return {
    netProfit: total,
    totalTrades: trades.length,
    wins,
    losses,
    winRate: trades.length ? wins / trades.length : 0,
    grossProfit: cents(grossProfit),
    grossLoss: cents(grossLoss),
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
    averageWin: wins ? grossProfit / wins : null,
    averageLoss: losses ? grossLoss / losses : null,
    costs: cents(costs),
    ...computeDrawdown(report),
    curve,
  }
}

/**
 * Drawdown of the closed-trade balance. Deposits and withdrawals move the peak
 * together with the balance, so taking money out is not counted as a loss.
 */
function computeDrawdown({ trades, cashFlows, startBalance }: Report) {
  const events = [
    ...cashFlows.map((c) => ({ time: c.time, amount: c.amount, isTrade: false })),
    ...trades.map((t) => ({ time: t.closeTime, amount: netProfit(t), isTrade: true })),
  ].sort((a, b) => a.time - b.time)

  let balance = startBalance ?? 0
  let peak = balance
  let maxDrawdown = 0
  let maxPercent = 0
  for (const { amount, isTrade } of events) {
    balance += amount
    peak = isTrade ? Math.max(peak, balance) : peak + amount
    maxDrawdown = Math.max(maxDrawdown, peak - balance)
    if (peak > 0) maxPercent = Math.max(maxPercent, (peak - balance) / peak)
  }
  return {
    maxDrawdown: cents(maxDrawdown),
    maxDrawdownPercent: startBalance === null ? null : maxPercent,
  }
}

const cents = (n: number) => Math.round(n * 100) / 100
