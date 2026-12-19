import { useState } from 'react'
import { formatMoney, formatSigned, signClass } from '../lib/format'
import { formatServerTime } from '../lib/parseReport'
import { netProfit, type Point } from '../lib/stats'

const PAGE = 25

export function TradeTable({ points }: { points: Point[] }) {
  const [shown, setShown] = useState(PAGE)
  const newestFirst = points.toReversed()

  return (
    <>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="ตารางออเดอร์">
        <table>
          <thead>
            <tr>
              <th>เวลาปิด</th>
              <th>Symbol</th>
              <th>ฝั่ง</th>
              <th className="num">Lot</th>
              <th className="num">ราคาเปิด</th>
              <th className="num">ราคาปิด</th>
              <th className="num">Comm. + swap</th>
              <th className="num">กำไรสุทธิ</th>
              <th className="num">สะสม</th>
            </tr>
          </thead>
          <tbody>
            {newestFirst.slice(0, shown).map(({ trade, value }, i) => (
              <tr key={i}>
                <td>{formatServerTime(trade.closeTime)}</td>
                <td>{trade.symbol}</td>
                <td>{trade.side === 'buy' ? 'Buy' : 'Sell'}</td>
                <td className="num">{trade.volume}</td>
                <td className="num">{trade.openPrice}</td>
                <td className="num">{trade.closePrice}</td>
                <td className="num">{formatMoney(trade.commission + trade.swap)}</td>
                <td className={`num ${signClass(netProfit(trade))}`}>{formatSigned(netProfit(trade))}</td>
                <td className="num">{formatMoney(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown < points.length && (
        <button onClick={() => setShown(shown + PAGE * 4)}>แสดงเพิ่ม (เหลือ {points.length - shown})</button>
      )}
    </>
  )
}
