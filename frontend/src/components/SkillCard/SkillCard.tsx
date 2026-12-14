import {
  type SkillXpAwardPresentation,
  type XpProgressStage,
} from '@/components/XpCelebration/XpCelebration.logic'
import type { SkillResponse } from '@rlrpg/shared/contracts'
import { Link2, Pencil, Plus } from 'lucide-react'
import { SkillProgress } from '@/components/SkillProgress/SkillProgress'
import { SkillIdentity } from '@/components/SkillIdentity/SkillIdentity'
import type { CustomPropertyStyle } from '@/types/style'
import { SkillCardLogic } from '@/components/SkillCard/SkillCard.logic'
import styles from './SkillCard.module.scss'

interface SkillCardProps {
  skill: SkillResponse
  animatedProgress?: XpProgressStage
  awardedXp?: SkillXpAwardPresentation
  offline?: boolean
  onDetails?: (skill: SkillResponse) => void
  onEdit?: (skill: SkillResponse) => void
  onLogXp?: (skill: SkillResponse) => void
}

export const SkillCard = ({
  skill,
  animatedProgress,
  awardedXp,
  offline = false,
  onDetails,
  onEdit,
  onLogXp,
}: SkillCardProps) => {
  const displayedProgress = SkillCardLogic.displayedProgress(
    skill,
    animatedProgress,
    awardedXp,
  )
  const content = (
    <>
      {onDetails && (
        <button
          type="button"
          aria-label={`${skill.name} ${skill.code} details`}
          className={styles.open}
          onClick={() => onDetails(skill)}
        />
      )}
      <SkillIdentity skill={skill} level={displayedProgress.level} />
      <SkillProgress
        skillName={skill.name}
        progress={displayedProgress}
        animatedProgress={animatedProgress}
        awardedXp={awardedXp}
      />
      {skill.tags.length > 0 && (
        <span className={styles.tags}>
          {skill.tags.map((tag) => (
            <small key={tag}>{tag}</small>
          ))}
        </span>
      )}
    </>
  )

  return (
    <article
      className={`${styles.skill} ${awardedXp === undefined ? '' : styles.skillAwarded}`}
      style={
        {
          '--skill-color': skill.headerColor,
        } as CustomPropertyStyle
      }
    >
      <div className={styles.mainAction}>{content}</div>
      <div className={styles.actions}>
        {onEdit !== undefined && (
          <button
            type="button"
            title="Edit skill"
            disabled={offline}
            onClick={() => onEdit(skill)}
          >
            <Pencil size={17} />
          </button>
        )}
        {onLogXp !== undefined && (
          <button
            type="button"
            title={`Add XP to ${skill.name}`}
            disabled={offline}
            onClick={() => onLogXp(skill)}
          >
            <Plus size={17} />
          </button>
        )}
        {skill.links.length > 0 && (
          <span title={SkillCardLogic.linksTitle(skill.links)}>
            <Link2 size={16} /> {skill.links.length}
          </span>
        )}
        <small className={styles.xpCount}>
          {displayedProgress.levelXp.toLocaleString()} /{' '}
          {displayedProgress.nextLevelXp.toLocaleString()} XP
        </small>
      </div>
    </article>
  )
}
