import { useState, useRef, useEffect, useCallback, useMemo } from 'react'

const INITIAL_ITEMS = [
  { id: 'ebike1',   name: 'E-Bike 1',   weight: 25, x_m: 0.50, y_ratio: 0.20 },
  { id: 'ebike2',   name: 'E-Bike 2',   weight: 25, x_m: 0.50, y_ratio: 0.80 },
  { id: 'gas',      name: 'Gasflasche', weight: 24, x_m: 1.95, y_ratio: 0.15 },
  { id: 'vorzelt',  name: 'Vorzelt',    weight: 30, x_m: 1.95, y_ratio: 0.85 },
  { id: 'wasser',   name: 'Wasser',     weight: 40, x_m: 6.00, y_ratio: 0.15 },
  { id: 'kuehlbox', name: 'Kühlbox',    weight: 15, x_m: 4.00, y_ratio: 0.85 },
  { id: 'kleidung', name: 'Kleidung',   weight: 15, x_m: 4.00, y_ratio: 0.15 },
  { id: 'grill',    name: 'Grill',      weight: 10, x_m: 7.00, y_ratio: 0.85 }
]

const CW = 580
const CH = 280
const ML = 30
const MR = 25
const MT = 25
const MB = 45
const MIN_PCT = 4

const fmt1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const fmt0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

function computeLayout(geo) {
  const totalL = geo.deichselLength + geo.bodyLength
  const availW = CW - ML - MR
  const availH = CH - MT - MB
  const sX = availW / totalL
  const sY = availH / geo.bodyWidth
  const s = Math.min(sX, sY)
  const usedW = totalL * s
  const coupX = ML + (availW - usedW) / 2
  const cy = MT + availH / 2
  const bodyW_px = geo.bodyWidth * s
  const deichW_px = Math.min(75, Math.max(32, bodyW_px * 0.42))
  const axleFromCoup = geo.deichselLength + geo.axleFromBodyFront
  return {
    s, coupX, cy, totalL, axleFromCoup,
    bodyL: coupX + geo.deichselLength * s,
    bodyR: coupX + totalL * s,
    bodyT: cy - bodyW_px / 2,
    bodyB: cy + bodyW_px / 2,
    deichL: coupX,
    deichR: coupX + geo.deichselLength * s,
    deichT: cy - deichW_px / 2,
    deichB: cy + deichW_px / 2,
    axleX: coupX + axleFromCoup * s
  }
}

function itemDims(item) {
  const w = Math.max(52, Math.min(92, String(item.name).length * 7 + 18))
  return { w, h: 30 }
}

function itemPx(item, L, geo) {
  const d = itemDims(item)
  const onDeich = item.x_m < geo.deichselLength
  const cx = L.coupX + item.x_m * L.s
  const top = onDeich ? L.deichT : L.bodyT
  const bot = onDeich ? L.deichB : L.bodyB
  const span = Math.max(0, (bot - top) - d.h)
  const cy = top + d.h / 2 + item.y_ratio * span
  return { left: cx - d.w / 2, top: cy - d.h / 2, w: d.w, h: d.h }
}

function ParamInput({ label, value, unit, min, max, step, onChange }) {
  return (
    <label className="param-label">
      <span>{label}</span>
      <span className="input-with-unit">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const v = parseFloat(e.target.value)
            if (!isNaN(v)) onChange(v)
          }}
        />
        <span className="unit">{unit}</span>
      </span>
    </label>
  )
}

export default function App() {
  const [geo, setGeo] = useState({
    deichselLength: 1.5,
    bodyLength: 6.0,
    bodyWidth: 2.3,
    axleFromBodyFront: 3.5
  })
  const [veh, setVeh] = useState({
    emptyWeight: 1200,
    emptyStuetzlast: 75,
    maxStuetzlast: 80
  })
  const [items, setItems] = useState(INITIAL_ITEMS)
  const [newName, setNewName] = useState('')
  const [newWeight, setNewWeight] = useState('')
  const [canvasScale, setCanvasScale] = useState(1)

  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const nextIdRef = useRef(1000)

  const L = useMemo(() => computeLayout(geo), [geo])

  const metrics = useMemo(() => {
    const axleFromCoup = Math.max(0.01, geo.deichselLength + geo.axleFromBodyFront)
    let moment = 0
    let wSum = 0
    items.forEach((it) => {
      const d = axleFromCoup - it.x_m
      moment += it.weight * d
      wSum += it.weight
    })
    const stAdd = moment / axleFromCoup
    const st = veh.emptyStuetzlast + stAdd
    const wt = veh.emptyWeight + wSum
    const pct = wt > 0 ? (st / wt) * 100 : 0
    const maxPct = wt > 0 ? (veh.maxStuetzlast / wt) * 100 : 0
    let state = 'ok'
    let msg = ''
    if (st > veh.maxStuetzlast) {
      state = 'danger'
      msg = `Stützlast überschreitet Grenze (${fmt0.format(veh.maxStuetzlast)} kg) um ${fmt1.format(st - veh.maxStuetzlast)} kg.`
    } else if (st < 25) {
      state = 'warn'
      msg = 'Stützlast unter 25 kg — zu gering für stabile Fahrt.'
    } else if (pct < MIN_PCT) {
      state = 'warn'
      msg = 'Stützlast unter 4 % vom Gesamtgewicht — Schlingergefahr bei höheren Geschwindigkeiten.'
    } else {
      msg = `Stützlast im sicheren Bereich (4 – ${fmt1.format(maxPct)} % erlaubt).`
    }
    return { stuetzlast: st, total: wt, percent: pct, state, msg }
  }, [items, geo, veh])

  useEffect(() => {
    const tL = geo.deichselLength + geo.bodyLength
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        x_m: Math.max(0.15, Math.min(it.x_m, tL - 0.15)),
        y_ratio: Math.max(0, Math.min(it.y_ratio, 1))
      }))
    )
  }, [geo.deichselLength, geo.bodyLength, geo.bodyWidth])

  useEffect(() => {
    const updateScale = () => {
      if (!wrapRef.current) return
      const avail = wrapRef.current.clientWidth
      setCanvasScale(avail < CW ? avail / CW : 1)
    }
    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
  }, [])

  const handleDragStart = useCallback(
    (e, itemId) => {
      e.preventDefault()
      const pt = e.touches ? e.touches[0] : e
      const startX = pt.clientX
      const startY = pt.clientY
      const item = items.find((i) => i.id === itemId)
      if (!item) return
      const origX_m = item.x_m
      const origY_r = item.y_ratio

      const move = (ev) => {
        ev.preventDefault()
        const p = ev.touches ? ev.touches[0] : ev
        const r = canvasRef.current.getBoundingClientRect()
        const sf = r.width / CW
        const dx = (p.clientX - startX) / sf
        const dy = (p.clientY - startY) / sf

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== itemId) return it
            const dims = itemDims(it)
            const oOnD = origX_m < geo.deichselLength
            const oT = oOnD ? L.deichT : L.bodyT
            const oB = oOnD ? L.deichB : L.bodyB
            const oSpan = Math.max(0, oB - oT - dims.h)
            const oCx = L.coupX + origX_m * L.s
            const oCy = oT + dims.h / 2 + origY_r * oSpan
            const nCx = oCx + dx
            const nCy = oCy + dy
            let nX_m = (nCx - L.coupX) / L.s
            const halfW_m = dims.w / 2 / L.s
            nX_m = Math.max(halfW_m, Math.min(nX_m, L.totalL - halfW_m))
            const onD = nX_m < geo.deichselLength
            const T = onD ? L.deichT : L.bodyT
            const B = onD ? L.deichB : L.bodyB
            const sp = B - T - dims.h
            let nY_r = sp <= 0 ? 0.5 : (nCy - T - dims.h / 2) / sp
            nY_r = Math.max(0, Math.min(nY_r, 1))
            return { ...it, x_m: nX_m, y_ratio: nY_r }
          })
        )
      }

      const up = () => {
        document.removeEventListener('mousemove', move)
        document.removeEventListener('mouseup', up)
        document.removeEventListener('touchmove', move)
        document.removeEventListener('touchend', up)
      }

      document.addEventListener('mousemove', move)
      document.addEventListener('mouseup', up)
      document.addEventListener('touchmove', move, { passive: false })
      document.addEventListener('touchend', up)
    },
    [items, geo, L]
  )

  const addItem = () => {
    const name = newName.trim()
    const weight = parseFloat(newWeight)
    if (!name || !weight || weight <= 0) return
    const id = `custom-${nextIdRef.current++}`
    setItems((prev) => [
      ...prev,
      {
        id,
        name,
        weight,
        x_m: geo.deichselLength + geo.bodyLength * 0.5,
        y_ratio: 0.5
      }
    ])
    setNewName('')
    setNewWeight('')
  }

  const deleteItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id))

  const updateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i
        if (field === 'weight') return { ...i, weight: parseFloat(value) || 0 }
        return { ...i, [field]: value }
      })
    )
  }

  const resetItems = () => setItems(INITIAL_ITEMS)
  const clearItems = () => setItems([])

  const balanceItems = () => {
    const axleFromCoup = geo.deichselLength + geo.axleFromBodyFront
    const tL = geo.deichselLength + geo.bodyLength
    setItems((prev) => {
      const rest = prev.filter((i) => i.x_m >= geo.deichselLength)
      const start = axleFromCoup + 0.3
      const end = Math.max(start + 0.01, tL - 0.3)
      return prev.map((it) => {
        if (it.x_m < geo.deichselLength) return it
        const idx = rest.findIndex((r) => r.id === it.id)
        const t = rest.length <= 1 ? 0.5 : idx / (rest.length - 1)
        return {
          ...it,
          x_m: start + t * (end - start),
          y_ratio: idx % 2 === 0 ? 0.15 : 0.85
        }
      })
    })
  }

  const dimY = CH - MB + 15

  return (
    <div className="app">
      <header>
        <h1>Stützlast-Simulator</h1>
        <p className="subtitle">
          Gewichtsverteilung im Wohnwagen für sichere Anhängerkupplungs-Stützlast
        </p>
      </header>

      <div className="metrics">
        <div className="metric-card">
          <div className="metric-label">Stützlast</div>
          <div className="metric-value">
            <span className={`state-${metrics.state}`}>{fmt1.format(metrics.stuetzlast)}</span> kg
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Gesamtgewicht</div>
          <div className="metric-value">{fmt0.format(metrics.total)} kg</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Anteil</div>
          <div className="metric-value">{fmt1.format(metrics.percent)} %</div>
        </div>
      </div>

      <div className={`status-msg state-${metrics.state}`}>{metrics.msg}</div>

      <div
        className="canvas-wrap"
        ref={wrapRef}
        style={{ height: CH * canvasScale + 'px' }}
      >
        <div
          ref={canvasRef}
          className="canvas"
          style={{ transform: `scale(${canvasScale})`, width: CW, height: CH }}
        >
          <svg
            viewBox={`0 0 ${CW} ${CH}`}
            width={CW}
            height={CH}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          >
            <rect
              x={L.deichL}
              y={L.deichT}
              width={L.deichR - L.deichL}
              height={L.deichB - L.deichT}
              className="chassis"
              rx="3"
            />
            <rect
              x={L.bodyL}
              y={L.bodyT}
              width={L.bodyR - L.bodyL}
              height={L.bodyB - L.bodyT}
              className="chassis"
              rx="10"
            />
            <line
              x1={L.bodyL + 8}
              y1={L.bodyT + 22}
              x2={L.bodyL + 28}
              y2={L.bodyT + 22}
              className="hatchline"
            />
            <line
              x1={L.bodyL + 8}
              y1={L.bodyT + 27}
              x2={L.bodyL + 25}
              y2={L.bodyT + 27}
              className="hatchline"
            />
            <line
              x1={L.axleX}
              y1={L.bodyT - 10}
              x2={L.axleX}
              y2={L.bodyB + 10}
              className="axle-line"
            />
            <circle cx={L.axleX} cy={L.bodyT - 5} r="4" className="axle-dot" />
            <circle cx={L.axleX} cy={L.bodyB + 5} r="4" className="axle-dot" />
            <text x={L.axleX + 5} y={L.bodyT - 14} className="svg-label">
              Achse
            </text>
            <circle cx={L.coupX - 4} cy={L.cy} r="6" className="coupling" />
            <text x={L.coupX - 18} y={L.deichT - 8} className="svg-label">
              Kupplung
            </text>
            <line x1={L.coupX - 4} y1={dimY} x2={L.axleX} y2={dimY} className="dimline" />
            <line
              x1={L.coupX - 4}
              y1={dimY - 4}
              x2={L.coupX - 4}
              y2={dimY + 4}
              className="dimline"
            />
            <line x1={L.axleX} y1={dimY - 4} x2={L.axleX} y2={dimY + 4} className="dimline" />
            <text
              x={(L.coupX + L.axleX) / 2}
              y={dimY + 14}
              className="dim-label"
              textAnchor="middle"
            >
              {fmt1.format(L.axleFromCoup)} m
            </text>
            <text
              x={(L.axleX + L.bodyR) / 2}
              y={dimY + 14}
              className="dim-label"
              textAnchor="middle"
            >
              {fmt1.format(L.totalL - L.axleFromCoup)} m
            </text>
          </svg>
          <div className="items-layer">
            {items.map((item) => {
              const p = itemPx(item, L, geo)
              return (
                <div
                  key={item.id}
                  className="item"
                  style={{ left: p.left, top: p.top, width: p.w, height: p.h }}
                  onMouseDown={(e) => handleDragStart(e, item.id)}
                  onTouchStart={(e) => handleDragStart(e, item.id)}
                >
                  <span className="item-name">{item.name}</span>
                  <span className="item-weight">{fmt0.format(item.weight)} kg</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="param-grid">
        <div>
          <h3>Geometrie</h3>
          <ParamInput
            label="Deichsellänge"
            value={geo.deichselLength}
            unit="m"
            min={0.5}
            max={3}
            step={0.1}
            onChange={(v) => setGeo({ ...geo, deichselLength: v })}
          />
          <ParamInput
            label="Aufbaulänge"
            value={geo.bodyLength}
            unit="m"
            min={3}
            max={10}
            step={0.1}
            onChange={(v) => setGeo({ ...geo, bodyLength: v })}
          />
          <ParamInput
            label="Aufbaubreite"
            value={geo.bodyWidth}
            unit="m"
            min={1.8}
            max={3}
            step={0.1}
            onChange={(v) => setGeo({ ...geo, bodyWidth: v })}
          />
          <ParamInput
            label="Achse ab Bug"
            value={geo.axleFromBodyFront}
            unit="m"
            min={1}
            max={8}
            step={0.1}
            onChange={(v) => setGeo({ ...geo, axleFromBodyFront: v })}
          />
        </div>
        <div>
          <h3>Wohnwagen &amp; Fahrzeug</h3>
          <ParamInput
            label="Leergewicht"
            value={veh.emptyWeight}
            unit="kg"
            min={400}
            max={3500}
            step={10}
            onChange={(v) => setVeh({ ...veh, emptyWeight: v })}
          />
          <ParamInput
            label="Leer-Stützlast"
            value={veh.emptyStuetzlast}
            unit="kg"
            min={0}
            max={200}
            step={1}
            onChange={(v) => setVeh({ ...veh, emptyStuetzlast: v })}
          />
          <ParamInput
            label="Max. Stützlast"
            value={veh.maxStuetzlast}
            unit="kg"
            min={20}
            max={300}
            step={5}
            onChange={(v) => setVeh({ ...veh, maxStuetzlast: v })}
          />
        </div>
      </div>

      <div className="items-section">
        <h3>Positionen</h3>
        {items.length === 0 && (
          <div className="empty-hint">Keine Positionen — neue unten hinzufügen.</div>
        )}
        {items.map((item) => (
          <div key={item.id} className="item-row">
            <input
              type="text"
              value={item.name}
              onChange={(e) => updateItem(item.id, 'name', e.target.value)}
              maxLength={24}
            />
            <input
              type="number"
              value={item.weight}
              onChange={(e) => updateItem(item.id, 'weight', e.target.value)}
              min={0}
              step={1}
            />
            <button
              className="btn-delete"
              onClick={() => deleteItem(item.id)}
              title="Löschen"
              aria-label="Löschen"
            >
              ×
            </button>
          </div>
        ))}
        <div className="add-form">
          <input
            type="text"
            placeholder="Bezeichnung"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={24}
            onKeyDown={(e) => e.key === 'Enter' && addItem()}
          />
          <input
            type="number"
            placeholder="kg"
            value={newWeight}
            onChange={(e) => setNewWeight(e.target.value)}
            step={1}
            min={0}
            onKeyDown={(e) => e.key === 'Enter' && addItem()}
          />
          <button onClick={addItem}>Hinzufügen</button>
        </div>
      </div>

      <div className="btn-row">
        <button onClick={resetItems}>Items zurücksetzen</button>
        <button onClick={balanceItems}>Heck-Ausgleich</button>
        <button onClick={clearItems}>Alles leeren</button>
      </div>

      <footer>
        <p>
          Die Berechnung basiert auf dem Hebelgesetz um die Radachse. Werte dienen zur
          Abschätzung — für präzise Angaben Stützlastwaage verwenden.
        </p>
      </footer>
    </div>
  )
}
