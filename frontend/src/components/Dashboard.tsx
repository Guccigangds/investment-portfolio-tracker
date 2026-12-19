import { useMemo } from 'react'
import { formatDate, formatMoney, formatPercent, formatSigned, signClass } from '../lib/format'
import { computeStats } from '../lib/stats'
import type { Report } from '../lib/types'
import { ProfitChart } from './ProfitChart'
import { TradeTable } from './TradeTable'

export function Dashboard({ report }: { report: Report }) {
  const stats = useMemo(() => computeStats(report), [report])
  const unit = report.currency ?? ''
  const first = report.trades[0]
  const last = report.trades[report.trades.length - 1]

  // Our total should land on the balance MT5 states. If not, say so instead of hiding it.
  const flows = report.cashFlows.reduce((sum, c) => sum + c.amount, 0)
  const gap =
    report.startBalance === null || report.endBalance === null
      ? 0
      : report.endBalance - (report.startBalance + flows + stats.netProfit)

  return (
    <>
      {Math.abs(gap) >= 0.01 && (
        <p className="notice">
          ยอดที่คำนวณได้ต่างจาก balance ในรายงาน {formatSigned(gap)} {unit} อาจมาจากออเดอร์ที่ยังเปิดอยู่
          หรือค่าธรรมเนียมที่ไม่อยู่ในรายการออเดอร์
        </p>
      )}

      <section className="summary">
        <div className="hero">
          <h2>กำไรสุทธิ</h2>
          <p className={`figure ${signClass(stats.netProfit)}`}>
            {formatSigned(stats.netProfit)} <small>{unit}</small>
          </p>
          <p className="muted">
            {formatDate(first.closeTime)} – {formatDate(last.closeTime)} รวม commission และ swap{' '}
            {formatSigned(stats.costs)}
          </p>
        </div>
        <dl>
          <Stat label="Win rate" value={formatPercent(stats.winRate)}>
            ชนะ {stats.wins} จาก {stats.totalTrades} ออเดอร์
          </Stat>
          <Stat label="Profit factor" value={stats.profitFactor?.toFixed(2) ?? '–'}>
            {stats.profitFactor === null ? 'ยังไม่มีออเดอร์ที่ขาดทุน' : 'กำไรรวม ÷ ขาดทุนรวม'}
          </Stat>
          <Stat label="Max drawdown" value={formatMoney(stats.maxDrawdown)}>
            {stats.maxDrawdownPercent === null
              ? 'คิดจากออเดอร์ที่ปิดแล้ว'
              : `สูงสุด ${formatPercent(stats.maxDrawdownPercent)} ของพอร์ต`}
          </Stat>
          <Stat label="กำไรเฉลี่ยต่อไม้ที่ชนะ" value={stats.averageWin === null ? '–' : formatMoney(stats.averageWin)}>
            ไม้ที่แพ้เสียเฉลี่ย {stats.averageLoss === null ? '–' : formatMoney(stats.averageLoss)}
          </Stat>
        </dl>
      </section>

      <section>
        <h2>กำไรสะสม{unit && ` (${unit})`}</h2>
        <p className="muted">หลังปิดแต่ละออเดอร์ ไม่รวมเงินฝากและถอน</p>
        <ProfitChart points={stats.curve} unit={unit} />
      </section>

      <section>
        <h2>ออเดอร์ที่ปิดแล้ว</h2>
        <p className="muted">เวลาตาม server ของโบรกเกอร์</p>
        <TradeTable points={stats.curve} />
      </section>
    </>
  )
}

function Stat({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="value">{value}</dd>
      <dd className="muted">{children}</dd>
    </div>
  )
}
