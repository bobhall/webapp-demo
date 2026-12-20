import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

function size(bytes) {
  const i = Math.min(4, Math.floor(Math.log2(Math.max(bytes, 1)) / 10))
  return (bytes / 1024 ** i).toFixed(i ? 1 : 0) + ' ' + ['B','KiB','MiB','GiB','TiB'][i]
}

function Trend({ title, history, column, children }) {
  const [cursor, setCursor] = useState(null)
  const points = history.map(row => ({ age: row[0], value: row[column],
    x: 900 - row[0], y: 100 - row[column] }))
  const latest = points.at(-1)
  const selected = cursor == null ? latest : points.reduce((a, b) =>
    Math.abs(b.x - cursor) < Math.abs(a.x - cursor) ? b : a)
  const segments = []
  points.forEach((point, i) => {
    if (!i || point.x - points[i-1].x > 3.5) segments.push([])
    segments.at(-1).push(point)
  })
  const gradient = 'fill-' + column
  function inspect(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    setCursor(900 * (event.clientX - rect.left) / rect.width)
  }
  return <article className="trend">
    <h2>{title}</h2>
    <strong>{latest.value.toFixed(1)}%</strong>
    <div className="plot" onPointerMove={inspect} onPointerDown={inspect}
      onPointerLeave={() => setCursor(null)} onPointerCancel={() => setCursor(null)}>
      <div className="scale"><span>100%</span><span>50%</span><span>0%</span></div>
      <svg viewBox="0 0 900 100" preserveAspectRatio="none" role="img"
        aria-label={title + ' over the last 15 minutes, peak ' + Math.max(...points.map(p => p.value)) + '%'}>
        <defs><linearGradient id={gradient} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".04" />
        </linearGradient></defs>
        {segments.map(group => {
          const line = 'M' + group.map(p => p.x + ',' + p.y).join(' L')
          return <g key={group[0].x}>
            <path d={line + ' V100 H' + group[0].x + ' Z'} fill={'url(#' + gradient + ')'} />
            <path d={line} fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
        })}
      </svg>
      <i style={{left: selected.x / 9 + '%', top: selected.y + '%'}} />
      {cursor != null && <output style={{left: 'clamp(65px, ' + selected.x / 9 + '%, 100% - 65px)'}}>
        {Math.floor(selected.age / 60)}m {Math.floor(selected.age % 60)}s ago · {selected.value}%
      </output>}
      <div className="timeline">{['−15m','−10m','−5m','Now'].map(label =>
        <span key={label}>{label}</span>)}</div>
    </div>
    {children}
  </article>
}

function Meter({title, value, children}) {
  return <article className="storage">
    <h2>{title} · {value.toFixed(1)}%</h2>
    <div className="track"><div style={{width: value + '%'}} /></div>
    {children}
  </article>
}

function Temperature({ celsius }) {
  const [unit, setUnit] = useState('C')
  const value = unit === 'F' ? celsius * 9 / 5 + 32 : celsius
  return (
    <span className="temperature">
      {value.toFixed(1)} °{unit}
      <span className="units" role="group" aria-label="CPU temperature unit">
        {['C', 'F'].map(option => (
          <button key={option} aria-pressed={unit === option}
            aria-label={option === 'C' ? 'Celsius' : 'Fahrenheit'}
            onClick={() => setUnit(option)}>°{option}</button>
        ))}
      </span>
    </span>
  )
}

function WifiSignal({ dbm }) {
  if (!Number.isFinite(dbm)) return null
  return <div className="signal">
    <span className="bars" aria-hidden="true">
      {[-90, -80, -70, -60].map((threshold, i) =>
        <span key={threshold} style={{height: 5 + i * 4, opacity: dbm >= threshold ? 1 : 0.2}} />
      )}
    </span>
    Wi-Fi · {dbm} dBm
  </div>
}

function App() {
  const [night, setNight] = useState(false)
  const [stats, setStats] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let stopped = false, timer
    async function refresh() {
      try {
        const response = await fetch('/api/stats', {signal: AbortSignal.timeout(5000)})
        if (!response.ok) throw Error()
        const data = await response.json()
        if (!stopped) {
          setStats(data)
          setFailed(false)
        }
      } catch {
        if (!stopped) setFailed(true)
      }
      if (!stopped) timer = setTimeout(refresh, 2000)
    }
    refresh()
    return () => { stopped = true; clearTimeout(timer) }
  }, [])

  const minutes = Math.floor(stats?.uptime / 60)
  const history = stats?.history ?? (stats ? [[0, stats.cpu, 100 * stats.used / stats.ram]] : [])
  return (
    <main className={night ? 'night' : ''}>
      <section>
        <header><small>RASPBERRY PI</small>
          <button onClick={() => setNight(!night)}>
            {night ? '☀  Switch to day' : '☾  Switch to night'}
          </button>
        </header>
        <h1>System overview</h1>
        <p role="status">{failed ? 'Connection lost · Retrying…' : stats ? '● Live · Updates every 2 seconds' : 'Connecting…'}</p>
        {stats && <>
          <p>{stats.host} · {stats.model} · Up {Math.floor(minutes/1440)}d {Math.floor(minutes/60)%24}h {minutes%60}m · Processes <b>{stats.processes ?? "—"}</b></p>
          {failed && <b>Showing last known readings</b>}
          <div className="grid trends">
            <Trend title="CPU usage" history={history} column={1}>
              {stats.cores} cores {stats.temp != null && <Temperature celsius={stats.temp} />}
            </Trend>
            <Trend title="Memory" history={history} column={2}>
              {size(stats.used)} of {size(stats.ram)}
            </Trend>
            <Meter title="Root storage" value={100*stats.occupied/stats.disk}>
              {size(stats.occupied)} of {size(stats.disk)}
            </Meter>
          </div>
          {stats.links.map(link => <article className="grid" key={link.name}>
            <div><h2>Network · {link.name}</h2>{link.addresses.join(', ')}
              <WifiSignal dbm={link.signalDbm} />
            </div>
            <div><h2>↓ Received</h2>{size(link.rx)}/s</div>
            <div><h2>↑ Sent</h2>{size(link.tx)}/s</div>
          </article>)}
        </>}
      </section>
      <svg aria-hidden="true" viewBox="0 0 1200 340" preserveAspectRatio="none">
        <path fill="var(--far)" d="M0 60 Q120 15 320 130 T680 120 T1020 100 L1200 40 V340 H0Z"/>
        <path fill="var(--mid)" d="M0 100 Q200 240 490 140 T920 150 T1200 90 V340 H0Z"/>
        <path fill="var(--near)" d="M0 165 Q220 95 530 220 T990 210 T1200 185 V340 H0Z"/>
        <path fill="var(--front)" d="M0 245 Q250 320 610 245 T1200 280 V340 H0Z"/>
      </svg>
      <div aria-hidden="true" className="orb" />
    </main>
  )
}

createRoot(document.getElementById('root')).render(<App />)
