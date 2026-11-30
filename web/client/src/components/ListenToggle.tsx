import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icons'

/** The orb: the one big Start/Stop control. Tilts toward the pointer, swells with mic volume. */
export function ListenToggle({ listening, connected, onToggle }: {
  listening: boolean; connected: boolean; onToggle: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [ripples, setRipples] = useState<number[]>([])

  // mic level -> CSS var, smoothed on animation frames
  useEffect(() => {
    let target = 0, cur = 0, raf = 0
    const onLevel = (e: Event) => { target = (e as CustomEvent<number>).detail || 0 }
    const tick = () => {
      cur += (target - cur) * 0.25
      target *= 0.92
      stage.current?.style.setProperty('--lvl', cur.toFixed(3))
      raf = requestAnimationFrame(tick)
    }
    window.addEventListener('wispriya-level', onLevel)
    raf = requestAnimationFrame(tick)
    return () => { window.removeEventListener('wispriya-level', onLevel); cancelAnimationFrame(raf) }
  }, [])

  const tilt = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 2 - 1
    const y = ((e.clientY - r.top) / r.height) * 2 - 1
    stage.current!.style.setProperty('--tx', Math.max(-1, Math.min(1, x)).toFixed(3))
    stage.current!.style.setProperty('--ty', Math.max(-1, Math.min(1, y)).toFixed(3))
  }
  const untilt = () => { stage.current?.style.setProperty('--tx', '0'); stage.current?.style.setProperty('--ty', '0') }

  const click = () => {
    const id = Date.now()
    setRipples(r => [...r, id])
    setTimeout(() => setRipples(r => r.filter(x => x !== id)), 800)
    onToggle()
  }

  return (
    <div className="flex flex-col items-center">
      <div ref={stage} className={'orb-stage' + (listening ? ' on' : '')}
        onPointerMove={tilt} onPointerLeave={untilt}>
        <span className="orb-halo" aria-hidden="true" />
        <span className="orb-floor" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <span className="orb-ring" aria-hidden="true" />
        <button className="orb" data-testid="listen-toggle" aria-pressed={listening}
          aria-label={listening ? 'Stop listening' : 'Start listening'} onClick={click}>
          <span className="orb-layer orb-base" />
          <span className="orb-layer orb-swirl" />
          <span className="orb-layer orb-swirl two" />
          <span className="orb-layer orb-spec" />
          <span className="orb-layer orb-glass-ring" />
          {ripples.map(id => <span key={id} className="ripple" />)}
          <span className="orb-center">
            <span className="orb-badge">
              {listening
                ? <span className="wave"><i /><i /><i /><i /><i /></span>
                : <Icon name="mic" size={28} stroke={2.2} />}
            </span>
          </span>
        </button>
      </div>
      <div className="orb-caption" role="status" aria-live="polite">
        <strong>{listening ? 'Listening for you' : 'Tap the orb to listen'}</strong>
        <span>
          {listening
            ? (connected ? "Your phone buzzes the moment it's about you." : 'Connecting…')
            : 'Works in the background, even on a call.'}
        </span>
      </div>
    </div>
  )
}
