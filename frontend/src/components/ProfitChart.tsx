import { useEffect, useRef, useState } from 'react'
import { formatDate, formatMoney, formatSigned, formatTick } from '../lib/format'
import { formatServerTime } from '../lib/parseReport'
import { netProfit, type Point } from '../lib/stats'

const HEIGHT = 280
const PAD = { top: 16, right: 16, bottom: 28, left: 60 }

export function ProfitChart({ points, unit }: { points: Point[]; unit: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  // The curve starts from zero when the first trade was opened
  const start = Math.min(points[0].trade.openTime, points[0].time)
  const end = points[points.length - 1].time
  const ticks = niceTicks(points.map((p) => p.value))
  const low = ticks[0]
  const high = ticks[ticks.length - 1]
  const compact = Math.max(Math.abs(low), Math.abs(high)) >= 10_000

  const plotRight = Math.max(width - PAD.right, PAD.left + 1)
  const baseline = HEIGHT - PAD.bottom
  const x = (time: number) => PAD.left + ((time - start) / (end - start || 1)) * (plotRight - PAD.left)
  const y = (value: number) => baseline - ((value - low) / (high - low)) * (baseline - PAD.top)

  const line = `M${x(start)},${y(0)}` + points.map((p) => `L${x(p.time).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const dateCount = width < 480 ? 3 : 5
  const dates = Array.from({ length: dateCount }, (_, i) => start + ((end - start) * i) / (dateCount - 1))

  function pick(clientX: number) {
    const px = clientX - box.current!.getBoundingClientRect().left
    let best = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].time) - px) < Math.abs(x(points[best].time) - px)) best = i
    }
    setActive(best)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    setActive(Math.min(points.length - 1, Math.max(0, (active ?? points.length - 1) + step)))
  }

  const point = active === null ? null : points[active]
  const last = points[points.length - 1]

  return (
    <div
      ref={box}
      className="chart"
      style={{ height: HEIGHT }}
      tabIndex={0}
      role="group"
      aria-label={`กราฟกำไรสะสม จบที่ ${formatSigned(last.value)} ${unit} ใช้ลูกศรซ้ายขวาเพื่อดูทีละออเดอร์`}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
      onFocus={(e) => e.target.matches(':focus-visible') && setActive(points.length - 1)}
      onBlur={() => setActive(null)}
      onKeyDown={onKeyDown}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'axis' : 'grid'} x1={PAD.left} x2={plotRight} y1={y(t)} y2={y(t)} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {formatTick(t, compact)}
              </text>
            </g>
          ))}
          {dates.map((d, i) => (
            <text key={i} x={x(d)} y={HEIGHT - 6} textAnchor={i === 0 ? 'start' : i === dateCount - 1 ? 'end' : 'middle'}>
              {formatDate(d)}
            </text>
          ))}
          <path className="area" d={`${line}L${x(end)},${y(0)}Z`} />
          <path className="line" d={line} />
          {point && <line className="axis" x1={x(point.time)} x2={x(point.time)} y1={PAD.top} y2={baseline} />}
          <circle className="dot" cx={x((point ?? last).time)} cy={y((point ?? last).value)} r={5} />
        </svg>
      )}
      {point && (
        <div
          className="tooltip"
          role="status"
          style={x(point.time) > width / 2 ? { right: width - x(point.time) + 12 } : { left: x(point.time) + 12 }}
        >
          <strong>
            {formatMoney(point.value)} {unit}
          </strong>
          <span>
            {point.trade.symbol} {point.trade.side === 'buy' ? 'Buy' : 'Sell'} {formatSigned(netProfit(point.trade))}
          </span>
          <span className="muted">{formatServerTime(point.time)}</span>
        </div>
      )}
    </div>
  )
}

/** About five round-numbered ticks that cover every value and always include zero. */
function niceTicks(values: number[]): number[] {
  let min = 0
  let max = 0
  for (const v of values) {
    min = Math.min(min, v)
    max = Math.max(max, v)
  }
  const raw = (max - min || 1) / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power
  const ticks: number[] = []
  for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) ticks.push(Number((i * step).toPrecision(12)))
  return ticks
}
