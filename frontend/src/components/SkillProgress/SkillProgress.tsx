import type {
  XpProgressStage,
  SkillXpAwardPresentation,
} from '@/components/XpCelebration/XpCelebration.logic'
import {
  SkillCardLogic,
  type SkillCardProgress,
} from '@/components/SkillCard/SkillCard.logic'
import type { CustomPropertyStyle } from '@/types/style'
import styles from './SkillProgress.module.scss'

interface SkillProgressProps {
  skillName: string
  progress: SkillCardProgress
  animatedProgress?: XpProgressStage
  awardedXp?: SkillXpAwardPresentation
}

export const SkillProgress = ({
  skillName,
  progress,
  animatedProgress,
  awardedXp,
}: SkillProgressProps) => (
  <span
    className={`${styles.progress} ${animatedProgress?.animate ? styles.progressAnimating : ''}`}
    style={
      {
        '--skill-progress': `${animatedProgress?.fillPercent ?? SkillCardLogic.progressPercent(progress)}%`,
        '--skill-progress-duration': `${animatedProgress?.transitionMs ?? 0}ms`,
      } as CustomPropertyStyle
    }
  >
    <span
      className={styles.track}
      role="progressbar"
      aria-label={`${skillName} level progress`}
      aria-valuemin={0}
      aria-valuemax={progress.nextLevelXp}
      aria-valuenow={progress.levelXp}
    >
      <span className={styles.progressFill} />
    </span>
    {awardedXp && (
      <small className={styles.xpGain}>
        +{awardedXp.amount.toLocaleString()} XP
      </small>
    )}
  </span>
)
