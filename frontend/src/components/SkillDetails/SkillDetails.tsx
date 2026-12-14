import { useState } from 'react'
import { Check, Plus, Trophy } from 'lucide-react'
import type {
  AchievementResponse,
  SkillResponse,
} from '@rlrpg/shared/contracts'
import { AppLogic } from '@/components/App/App.logic'
import { Activities } from '@/components/Activities/Activities'
import { AchievementDialog } from '@/components/AchievementDialog/AchievementDialog'
import { HistoryPanel } from '@/components/HistoryPanel/HistoryPanel'
import { Modal } from '@/components/Modal/Modal'
import { SkillProgress } from '@/components/SkillProgress/SkillProgress'
import { SkillIdentity } from '@/components/SkillIdentity/SkillIdentity'
import type { XpAwardPresentation } from '@/components/XpCelebration/XpCelebration.logic'
import { useAppSelector } from '@/hooks'
import styles from './SkillDetails.module.scss'

interface SkillDetailsProps {
  skill: SkillResponse
  onClose: () => void
  today?: string
  onXpAwarded?: (presentation: XpAwardPresentation) => void
}

const tabs = ['Activities', 'Achievements', 'History'] as const

export const SkillDetails = ({
  skill,
  onClose,
  today,
  onXpAwarded,
}: SkillDetailsProps) => {
  const { achievements, connection, user } = useAppSelector(
    (state) => state.app,
  )
  const [tab, setTab] = useState<(typeof tabs)[number]>('Activities')
  const [selected, setSelected] = useState<AchievementResponse | 'new' | null>(
    null,
  )
  if (selected)
    return (
      <AchievementDialog
        skill={skill}
        achievement={selected === 'new' ? null : selected}
        onClose={() => setSelected(null)}
      />
    )
  const header = (
    <div className={styles.summary}>
      <SkillIdentity skill={skill} details />
      <SkillProgress skillName={skill.name} progress={skill} />
      <div className={styles.totals} aria-live="polite">
        <strong>
          {skill.levelXp.toLocaleString()} /{' '}
          {skill.nextLevelXp.toLocaleString()} XP
        </strong>
        <span>{skill.totalXp.toLocaleString()} total XP</span>
      </div>
    </div>
  )
  return (
    <Modal
      title={skill.name}
      header={header}
      onClose={onClose}
      wide
      style={{ '--skill-color': skill.headerColor }}
    >
      <div className={styles.body}>
        <div className={styles.tabs} role="tablist" aria-label="Skill details">
          {tabs.map((value) => (
            <button
              key={value}
              role="tab"
              aria-selected={tab === value}
              aria-controls="skill-panel"
              id={`tab-${value}`}
              onClick={() => setTab(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <div id="skill-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === 'Activities' && (
            <Activities
              skillId={skill.id}
              today={today ?? AppLogic.today(user?.timezone)}
              onXpAwarded={onXpAwarded}
            />
          )}
          {tab === 'Achievements' && (
            <div className={styles.grid}>
              {achievements
                .filter((item) => item.skillId === skill.id)
                .map((item) => (
                  <button
                    key={item.id}
                    className={`${styles.achievement} ${item.earnedEntryId ? '' : styles.unearned}`}
                    onClick={() => setSelected(item)}
                    title={`${item.name} · ${item.earnedEntryId ? 'Obtained' : 'Not obtained'}`}
                  >
                    {item.icon.startsWith('data:image/') ? (
                      <img alt="" src={item.icon} />
                    ) : !item.icon || item.icon === '🏆' ? (
                      <Trophy size={44} strokeWidth={1.2} />
                    ) : (
                      <span>{item.icon}</span>
                    )}
                    <strong>{item.name}</strong>
                    {item.earnedEntryId && (
                      <Check size={16} aria-label="Obtained" />
                    )}
                  </button>
                ))}
              <button
                className={styles.add}
                aria-label="Add achievement"
                disabled={connection === 'offline'}
                onClick={() => setSelected('new')}
              >
                <Plus />
              </button>
            </div>
          )}
          {tab === 'History' && <HistoryPanel skillId={skill.id} />}
        </div>
      </div>
    </Modal>
  )
}
