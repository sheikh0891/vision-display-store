import { useEffect, useState, type CSSProperties } from 'react'
import { Pause, Play, Sparkles } from 'lucide-react'
import { NEW_YEAR_YEAR, newYearCountdown } from '@/lib/new-year'

const particles = Array.from({ length: 24 }, (_, i) => ({
  left: (i * 37 + 7) % 100, top: (i * 19 + 13) % 100, delay: -(i % 7),
}))

/** One fixed New Year, with a stable SSR fallback and an explicit animation control. */
export function FestiveHero() {
  const [countdown, setCountdown] = useState<ReturnType<typeof newYearCountdown> | null>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    setCountdown(newYearCountdown(Date.now()))
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPlaying(!preference.matches)
    const changed = () => setPlaying(!preference.matches)
    preference.addEventListener('change', changed)
    return () => preference.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    if (!playing) return
    const tick = () => setCountdown(newYearCountdown(Date.now()))
    tick()
    const interval = window.setInterval(tick, 1000)
    return () => window.clearInterval(interval)
  }, [playing])

  const units = [
    { label: 'Jours', value: countdown?.days },
    { label: 'Heures', value: countdown?.hours },
    { label: 'Minutes', value: countdown?.minutes },
    { label: 'Secondes', value: countdown?.seconds },
  ]
  return <div className={`new-year ${playing ? 'is-playing' : 'is-paused'}`}>
    <div className="new-year-decoration" aria-hidden="true">
      <div className="new-year-orbit new-year-orbit-left"/><div className="new-year-orbit new-year-orbit-right"/>
      <div className="new-year-watermark">{NEW_YEAR_YEAR}</div>
      {particles.map((p, i) => <i key={i} className="new-year-particle" style={{ left: `${p.left}%`, top: `${p.top}%`, animationDelay: `${p.delay}s`, '--particle-rotation': `${i * 23}deg` } as CSSProperties}/>)}
    </div>
    <div className="new-year-content">
      <div className="new-year-kicker"><Sparkles size={14}/><span>ENSEMBLE VERS {NEW_YEAR_YEAR}</span><Sparkles size={14}/></div>
      <h2>{countdown?.complete ? 'Bonne année 2027 !' : 'Une nouvelle année. Mille possibilités.'}</h2>
      {countdown?.complete ? <p className="new-year-wishes" role="status">Toute l’équipe TOUT∞SUITE vous souhaite une année pleine de belles découvertes.</p> : <>
        <div className="new-year-countdown" role="timer" aria-label="Compte à rebours du Nouvel An 2027" aria-live="off">
          {units.map(({ label, value }) => <div className="new-year-unit" key={label}><div className="new-year-digit"><span key={value}>{value === undefined ? '—' : String(value).padStart(2, '0')}</span></div><span className="new-year-label">{label}</span></div>)}
        </div>
        <p className="new-year-date">1er janvier 2027 · Minuit à Dakar</p>
      </>}
      <button className="new-year-toggle" type="button" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={12}/> : <Play size={12}/>} {playing ? 'Mettre en pause' : 'Reprendre les animations'}</button>
    </div>
  </div>
}
