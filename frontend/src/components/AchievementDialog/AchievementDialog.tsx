import { useState, type FormEvent } from 'react'
import type {
  AchievementResponse,
  SkillResponse,
} from '@rlrpg/shared/contracts'
import { MAXIMUM_MANUAL_XP } from '@rlrpg/shared/progressionRules'
import { api, apiErrorMessage } from '@/api'
import { useAppDispatch, useAppSelector } from '@/hooks'
import { refreshData } from '@/store'
import { Modal } from '@/components/Modal/Modal'
import { WholeNumberInput } from '@/components/WholeNumberInput/WholeNumberInput'
import styles from './AchievementDialog.module.scss'

const AchievementIcon = ({ icon }: { icon: string }) =>
  icon.startsWith('data:image/') ? (
    <img src={icon} alt="" />
  ) : (
    <span>{icon || '🏆'}</span>
  )

export const AchievementDialog = ({
  skill,
  achievement,
  onClose,
}: {
  skill: SkillResponse
  achievement: AchievementResponse | null
  onClose: () => void
}) => {
  const dispatch = useAppDispatch()
  const offline = useAppSelector((state) => state.app.connection === 'offline')
  const [name, setName] = useState(achievement?.name ?? '')
  const [description, setDescription] = useState(achievement?.description ?? '')
  const [icon, setIcon] = useState(achievement?.icon ?? '🏆')
  const [xp, setXp] = useState(String(achievement?.xp ?? 0))
  const [bonusAward, setBonusAward] = useState(achievement?.bonusAward ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const earned = Boolean(achievement?.earnedEntryId)
  const run = async (action: () => Promise<object>) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await dispatch(refreshData()).unwrap()
      onClose()
    } catch (error) {
      setError(apiErrorMessage(error as Error))
    } finally {
      setBusy(false)
    }
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    const payload = { name, description, icon, xp: Number(xp), bonusAward }
    const path = `/skills/${skill.id}/achievements`
    void run(() =>
      achievement
        ? api.put(`${path}/${achievement.id}`, payload)
        : api.post(path, payload),
    )
  }
  const upload = async (file?: File) => {
    if (!file) return
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
        file.type,
      ) ||
      file.size > 140000
    ) {
      setError('Choose a PNG, JPEG, WebP, or GIF image smaller than 140 KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setIcon(String(reader.result))
    reader.onerror = () => setError('Unable to read this image.')
    reader.readAsDataURL(file)
  }
  return (
    <Modal
      title={achievement ? 'Achievement details' : 'Add achievement'}
      onClose={onClose}
    >
      <form className={styles.body} onSubmit={save}>
        <div className={styles.preview}>
          <AchievementIcon icon={icon} />
        </div>
        {earned && (
          <p>
            Obtained {achievement?.obtainedAt}. Undo the achievement to edit its
            reward.
          </p>
        )}
        <fieldset disabled={offline || busy || earned}>
          <label>
            Name
            <input
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Emoji
            <input
              maxLength={16}
              value={icon.startsWith('data:') ? '' : icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </label>
          <label>
            Or upload an image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </label>
          <label>
            Description
            <textarea
              maxLength={4000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            XP reward
            <WholeNumberInput
              min={0}
              max={MAXIMUM_MANUAL_XP}
              required
              value={xp}
              onValueChange={setXp}
            />
          </label>
          <label>
            Bonus award
            <input
              maxLength={1000}
              placeholder="Optional reward"
              value={bonusAward}
              onChange={(e) => setBonusAward(e.target.value)}
            />
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          {!earned && (
            <button disabled={offline || busy} type="submit">
              Save
            </button>
          )}
        </footer>
        {achievement && (
          <button
            className={styles.primary}
            type="button"
            disabled={offline || busy}
            onClick={() =>
              void run(() =>
                api.put(`/achievements/${achievement.id}/obtained`, {
                  obtained: !earned,
                }),
              )
            }
          >
            {earned
              ? 'Undo achievement and XP'
              : `Mark obtained (+${achievement.xp} XP)`}
          </button>
        )}
      </form>
    </Modal>
  )
}
