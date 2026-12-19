import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

function App() {
  const [night, setNight] = useState(false)
  return (
    <main className={night ? 'night' : ''}>
      <section>
        <small>RASPBERRY PI DEMO</small>
        <h1>Hello, World!</h1>
        <button onClick={() => setNight(!night)}>
          {night ? '☀  Switch to day' : '☾  Switch to night'}
        </button>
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
