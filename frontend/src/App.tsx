import { useRef, useState } from 'react'
import { Dashboard } from './components/Dashboard'
import { parseReport, ReportError } from './lib/parseReport'
import type { Report } from './lib/types'

interface Loaded {
  report: Report
  name: string
  isSample: boolean
}

export function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function load(name: string, isSample: boolean, read: () => Promise<ArrayBuffer>) {
    setBusy(true)
    setError(null)
    try {
      setLoaded({ report: await parseReport(await read()), name, isSample })
    } catch (e) {
      console.error(e)
      setError(e instanceof ReportError ? e.message : 'อ่านไฟล์นี้ไม่ได้ ต้องเป็นรายงาน MT5 แบบ HTML หรือ XLSX')
    } finally {
      setBusy(false)
    }
  }

  const loadFile = (file: File | undefined) => {
    if (file) void load(file.name, false, () => file.arrayBuffer())
  }

  const loadSample = () =>
    load('ข้อมูลตัวอย่าง', true, async () => {
      const response = await fetch(`${import.meta.env.BASE_URL}sample-report.html`)
      if (!response.ok) throw new Error(`Sample report: HTTP ${response.status}`)
      return response.arrayBuffer()
    })

  const chooseFile = () => input.current?.click()

  return (
    <main
      className={dragging ? 'dragging' : ''}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        loadFile(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={input}
        type="file"
        accept=".html,.htm,.xlsx"
        hidden
        onChange={(e) => {
          loadFile(e.target.files?.[0])
          e.target.value = '' // so the same file can be chosen again
        }}
      />

      <header>
        <div>
          <h1>Portfolio Tracker</h1>
          {loaded && <p className="muted">{loaded.name}</p>}
        </div>
        {loaded && (
          <button onClick={chooseFile} disabled={busy}>
            เปิดไฟล์อื่น
          </button>
        )}
      </header>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      {loaded ? (
        <>
          {loaded.isSample && <p className="notice">นี่คือข้อมูลที่แต่งขึ้นเพื่อให้ลองดูหน้าตา ไม่ใช่ผลเทรดจริง</p>}
          <Dashboard key={loaded.name} report={loaded.report} />
        </>
      ) : (
        <section className="upload">
          <h2>ดูผลเทรดของคุณจากรายงาน MT5</h2>
          <p>ลากไฟล์ HTML หรือ XLSX มาวางที่หน้านี้ หรือเลือกไฟล์ ข้อมูลจะถูกอ่านในเบราว์เซอร์นี้เท่านั้น ไม่ถูกส่งไปไหน</p>
          <div className="actions">
            <button className="primary" onClick={chooseFile} disabled={busy}>
              เลือกไฟล์รายงาน
            </button>
            <button onClick={loadSample} disabled={busy}>
              ลองด้วยข้อมูลตัวอย่าง
            </button>
          </div>
          <p className="muted">
            วิธีเอาไฟล์จาก MT5: เปิดแท็บ History คลิกขวา เลือกช่วงเวลา แล้วเลือก Report เป็น HTML หรือ Open XML
          </p>
        </section>
      )}
    </main>
  )
}
