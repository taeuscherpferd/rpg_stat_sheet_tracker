import type { SkillResponse } from '@rlrpg/shared/contracts'
import { StreakBadge } from '@/components/StreakBadge/StreakBadge'
import styles from './SkillIdentity.module.scss'

interface SkillIdentityProps {
  skill: SkillResponse
  level?: number
  details?: boolean
}

export const SkillIdentity = ({
  skill,
  level = skill.level,
  details = false,
}: SkillIdentityProps) => {
  const Name = details ? 'h2' : 'strong'
  const streak = skill.streakCount ?? 0
  return (
    <div className={`${styles.row} ${details ? styles.details : ''}`}>
      <span className={styles.icon} aria-hidden="true">
        {skill.emoji || skill.code.slice(0, 1)}
      </span>
      <div className={styles.identity}>
        <Name className={styles.name} title={skill.name}>
          {skill.name}
        </Name>
        <div className={styles.meta}>
          <small>{skill.code}</small>
          {streak > 0 && (
            <StreakBadge count={streak} best={skill.bestStreak ?? streak} />
          )}
        </div>
      </div>
      <span className={styles.level}>
        Level <strong>{level}</strong>
      </span>
    </div>
  )
}
