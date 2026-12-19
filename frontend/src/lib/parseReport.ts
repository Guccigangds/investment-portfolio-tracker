import { readSheet } from 'read-excel-file/universal-single-thread'
import type { CashFlow, Report, Trade } from './types'

type Cell = string | number | null
type Row = Cell[]

export class ReportError extends Error {}

export async function parseReport(data: ArrayBuffer): Promise<Report> {
  const bytes = new Uint8Array(data)
  // .xlsx files are zip archives, which start with "PK"
  const isXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b
  const rows = isXlsx ? await readXlsxRows(data) : readHtmlRows(decodeText(bytes))
  return parseRows(rows)
}

/** MT5 saves HTML reports as UTF-16, but re-saved files are often UTF-8. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  const isUtf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes.length > 1 && bytes[1] === 0)
  return new TextDecoder(isUtf16 ? 'utf-16le' : 'utf-8').decode(bytes)
}

function readHtmlRows(html: string): Row[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.querySelectorAll('tr')].map((tr) =>
    [...tr.children]
      // MT5 puts an invisible spacer cell inside each position row
      .filter((cell) => !cell.classList.contains('hidden'))
      .map((cell) => cell.textContent?.trim() || null),
  )
}

async function readXlsxRows(data: ArrayBuffer): Promise<Row[]> {
  const rows = await readSheet(data)
  return rows.map((row) =>
    row.map((cell) => {
      if (cell instanceof Date) return formatServerTime(cell.getTime(), true)
      return typeof cell === 'number' ? cell : cell === null ? null : String(cell).trim() || null
    }),
  )
}

/** "10 000.50" -> 10000.5. Returns null for anything that is not entirely a number. */
export function toNumber(cell: Cell | undefined): number | null {
  if (typeof cell === 'number') return cell
  if (!cell) return null
  const text = cell.replace(/\s/g, '')
  return /^[-+]?\d+(\.\d+)?$/.test(text) ? Number(text) : null
}

export function toTime(cell: Cell | undefined): number | null {
  if (typeof cell !== 'string') return null
  const m = /^(\d{4})[.\-/](\d\d)[.\-/](\d\d) (\d\d):(\d\d)(?::(\d\d))?$/.exec(cell)
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) : null
}

export function formatServerTime(time: number, seconds = false): string {
  return new Date(time).toISOString().slice(0, seconds ? 19 : 16).replace('T', ' ')
}

const isSide = (cell: Cell | undefined): cell is 'buy' | 'sell' => cell === 'buy' || cell === 'sell'

/**
 * Rows are recognised by their shape, not by section titles, because MT5
 * translates titles and headers into the terminal's language.
 */
export function parseRows(rows: Row[]): Report {
  const trades: Trade[] = []
  const deals: Deal[] = []
  let currency: string | null = null

  for (const row of rows) {
    const trade = toTrade(row)
    if (trade) {
      trades.push(trade)
      continue
    }
    const deal = toDeal(row)
    if (deal) {
      deals.push(deal)
      continue
    }
    // Account line: "12345678 (USD, Broker-Server, real, Hedge)"
    if (!currency && toTime(row[0]) === null) {
      for (const cell of row) {
        const m = typeof cell === 'string' && /^\d+\s*\(([A-Z]{3,4}),/.exec(cell)
        if (m) currency = m[1]
      }
    }
  }

  if (trades.length === 0) {
    throw new ReportError(
      'ไม่พบออเดอร์ที่ปิดแล้วในไฟล์นี้ ตรวจสอบว่าเป็นรายงานจากแท็บ History ของ MT5 และช่วงเวลาที่เลือกมีการเทรด',
    )
  }

  trades.sort((a, b) => a.closeTime - b.closeTime)
  const cashFlows: CashFlow[] = deals
    .filter((d) => !d.isTrade && d.total !== 0)
    .map((d) => ({ time: d.time, amount: d.total }))

  return {
    currency,
    trades,
    cashFlows,
    startBalance: deals.length ? round(deals[0].balance - deals[0].total) : null,
    endBalance: deals.at(-1)?.balance ?? null,
  }
}

/**
 * Positions: open time, id, symbol, side, volume, open price, S/L, T/P,
 * close time, close price, commission, swap, profit.
 */
function toTrade(row: Row): Trade | null {
  const openTime = toTime(row[0])
  const closeTime = toTime(row[8])
  const side = row[3]
  if (openTime === null || closeTime === null || !isSide(side) || !row[2]) return null

  const volume = toNumber(row[4])
  const openPrice = toNumber(row[5])
  const closePrice = toNumber(row[9])
  const profit = toNumber(row[12])
  // Rows of the Orders section look similar but have no numbers here
  if (volume === null || openPrice === null || closePrice === null || profit === null) return null

  return {
    id: String(row[1] ?? ''),
    symbol: String(row[2]),
    side,
    volume,
    openPrice,
    closePrice,
    openTime,
    closeTime,
    commission: toNumber(row[10]) ?? 0,
    swap: toNumber(row[11]) ?? 0,
    profit,
  }
}

interface Deal {
  time: number
  isTrade: boolean
  /** Everything this deal added to the balance. */
  total: number
  balance: number
}

/**
 * Deals: time, id, symbol, type, direction, volume, price, order, commission,
 * [fee], swap, profit, balance, comment. Older MT5 builds have no fee column.
 */
function toDeal(row: Row): Deal | null {
  const time = toTime(row[0])
  const type = row[3]
  if (time === null || typeof type !== 'string' || toTime(row[8]) !== null) return null

  const balanceAt = row.length >= 14 ? 12 : 11
  const balance = toNumber(row[balanceAt])
  const profit = toNumber(row[balanceAt - 1])
  if (balance === null || profit === null) return null

  let total = 0
  for (let i = 8; i < balanceAt; i++) total += toNumber(row[i]) ?? 0
  return { time, isTrade: isSide(type), total: round(total), balance }
}

const round = (n: number) => Math.round(n * 100) / 100
