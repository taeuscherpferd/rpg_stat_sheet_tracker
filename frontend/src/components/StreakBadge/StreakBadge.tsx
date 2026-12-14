import { useEffect, useRef, useId, useState } from 'react'
import streakFlame from '@/assets/streak-flame.png'
import styles from './StreakBadge.module.scss'

interface StreakBadgeProps {
  count: number
  best?: number
}

export const StreakBadge = ({ count, best }: StreakBadgeProps) => {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const tooltipId = useId()
  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !trigger.current?.contains(event.target)
      )
        setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const label = `${count} day streak`
  const content = (
    <>
      <img src={streakFlame} alt="" />
      {count}
    </>
  )
  if (best === undefined)
    return count > 0 ? (
      <span role="img" aria-label={label} className={styles.badge}>
        {content}
      </span>
    ) : null
  return (
    <button
      ref={trigger}
      type="button"
      className={styles.badge}
      aria-label={label}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => setOpen(true)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {content}
      {open && (
        <span className={styles.tooltip} role="tooltip" id={tooltipId}>
          <span>Current:</span>
          <strong>{count}</strong>
          <span>Best:</span>
          <strong>{best}</strong>
        </span>
      )}
    </button>
  )
}
