import { readFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { parseReport, toNumber } from './parseReport'
import { computeStats } from './stats'

const buffer = (bytes: Uint8Array) => new Uint8Array(bytes).buffer
const utf8 = (text: string) => buffer(new TextEncoder().encode(text))
function utf16(text: string) {
  const out = new Uint8Array(2 + text.length * 2)
  out.set([0xff, 0xfe])
  for (let i = 0; i < text.length; i++) {
    out[2 + i * 2] = text.charCodeAt(i) & 0xff
    out[3 + i * 2] = text.charCodeAt(i) >> 8
  }
  return out.buffer
}

type Cells = (string | number)[]
const DEPOSIT: Cells = ['2026.01.01 09:00:00', 1, '', 'balance', '', '', '', '', '0.00', '0.00', '0.00', '1 000.00', '1 000.00', 'Deposit']
const WIN: Cells = ['2026.01.05 10:00:00', 11, 'EURUSD', 'buy', '0.10', '1.10000', '', '', '2026.01.05 12:00:00', '1.11000', '-1.00', '-0.50', '101.50']
const LOSS: Cells = ['2026.01.06 10:00:00', 12, 'XAUUSD', 'sell', '0.10', '2 000.00', '', '', '2026.01.06 12:00:00', '2 020.00', '0.00', '0.00', '-200.00']
const ORDER: Cells = ['2026.01.05 10:00:00', 11, 'EURUSD', 'buy', '0.10 / 0.10', 'market', '', '', '2026.01.05 10:00:00', 'filled', '', '', '']
const OPEN: Cells = ['2026.01.07 10:00:00', 13, 'EURUSD', 'buy', '0.10', '1.10000', '', '', '1.20000', '0.00', '100.00', '', '']
const LAST_DEAL: Cells = ['2026.01.06 12:00:00', 5, 'XAUUSD', 'buy', 'out', '0.10', '2 020.00', 12, '0.00', '0.00', '0.00', '-200.00', '900.00', '']

const html = (rows: Cells[]) =>
  `<table><tr><th>Account:</th><th>123456 (USD, Demo-Server, demo, Hedge)</th></tr>${rows
    .map((row) => {
      const cells = row.map((c) => `<td>${c}</td>`)
      if (row === WIN || row === LOSS) cells.splice(4, 0, '<td class="hidden" colspan="8"></td>')
      return `<tr>${cells.join('')}</tr>`
    })
    .join('')}</table>`

const ALL = [LOSS, WIN, ORDER, DEPOSIT, LAST_DEAL, OPEN]

describe('parseReport', () => {
  it.each([
    ['UTF-8', utf8],
    ['UTF-16', utf16],
  ])('reads a %s HTML report', async (_, encode) => {
    const report = await parseReport(encode(html(ALL)))
    expect(report.currency).toBe('USD')
    expect(report.trades.map((t) => t.id)).toEqual(['11', '12'])
    expect(report.trades[1]).toMatchObject({ side: 'sell', openPrice: 2000, closePrice: 2020, profit: -200 })
    expect(report.cashFlows).toEqual([{ time: Date.UTC(2026, 0, 1, 9), amount: 1000 }])
    expect(report.startBalance).toBe(0)
    expect(report.endBalance).toBe(900)
  })

  it('reads an XLSX report', async () => {
    const rows = ALL.map((row) => row.map((c) => toNumber(c) ?? c))
    const sheet = rows
      .map((row, r) => {
        const cells = row.map((c, i) => {
          const ref = `${String.fromCharCode(65 + i)}${r + 1}`
          if (c === '') return ''
          return typeof c === 'number' ? `<c r="${ref}"><v>${c}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${c}</t></is></c>`
        })
        return `<row r="${r + 1}">${cells.join('')}</row>`
      })
      .join('')
    const ns = 'http://schemas.openxmlformats.org'
    const rel = `${ns}/officeDocument/2006/relationships`
    const file = zipSync({
      '[Content_Types].xml': strToU8(`<Types xmlns="${ns}/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`),
      '_rels/.rels': strToU8(`<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
      'xl/workbook.xml': strToU8(`<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`),
      'xl/_rels/workbook.xml.rels': strToU8(`<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
      'xl/worksheets/sheet1.xml': strToU8(`<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${sheet}</sheetData></worksheet>`),
    })
    const report = await parseReport(buffer(file))
    expect(report.trades.map((t) => t.profit)).toEqual([101.5, -200])
    expect(report.endBalance).toBe(900)
    expect(report.startBalance).toBe(0)
  })

  it('reads deals from older builds without a fee column', async () => {
    const withoutFee = DEPOSIT.filter((_, i) => i !== 9)
    const report = await parseReport(utf8(html([WIN, withoutFee])))
    expect(report.cashFlows[0].amount).toBe(1000)
    expect(report.endBalance).toBe(1000)
  })

  it('rejects files with no closed trades', async () => {
    await expect(parseReport(utf8('<p>hello</p>'))).rejects.toThrow('ไม่พบออเดอร์')
  })
})

describe('computeStats', () => {
  it('includes commission and swap', async () => {
    const stats = computeStats(await parseReport(utf8(html(ALL))))
    expect(stats).toMatchObject({
      netProfit: -100,
      winRate: 0.5,
      grossProfit: 100,
      grossLoss: 200,
      profitFactor: 0.5,
      costs: -1.5,
      maxDrawdown: 200,
    })
    expect(stats.maxDrawdownPercent).toBeCloseTo(200 / 1100)
    expect(stats.curve.map((p) => p.value)).toEqual([100, -100])
  })

  it('does not count a withdrawal as drawdown', async () => {
    const report = await parseReport(utf8(html([WIN, DEPOSIT])))
    report.cashFlows.push({ time: Date.UTC(2026, 0, 8), amount: -500 })
    expect(computeStats(report).maxDrawdown).toBe(0)
  })

  it('has no profit factor without losses', async () => {
    expect(computeStats(await parseReport(utf8(html([WIN])))).profitFactor).toBeNull()
  })

  it('agrees with the balance stated in the sample report', async () => {
    const report = await parseReport(buffer(readFileSync('public/sample-report.html')))
    const deposits = report.cashFlows.reduce((sum, c) => sum + c.amount, 0)
    expect(report.startBalance! + deposits + computeStats(report).netProfit).toBeCloseTo(report.endBalance!, 2)
  })
})
