import { describe, expect, it } from 'vitest'
import type { SkillResponse } from '@rlrpg/shared/contracts'
import { SkillSheetLogic } from './SkillSheet.logic'

const makeSkill = (
  name: string,
  code: string,
  level: number,
  streakCount?: number,
): SkillResponse => ({
  id: code,
  name,
  code,
  emoji: null,
  tags: code === 'WCR' ? ['craft', 'wood'] : [],
  headerColor: '#334b3f',
  archived: false,
  totalXp: 0,
  level,
  levelXp: 0,
  nextLevelXp: 100,
  links: [],
  ...(streakCount === undefined ? {} : { streakCount }),
})

const skills = [
  makeSkill('Wood Carving', 'WCR', 3),
  makeSkill('Alchemy', 'ALC', 5),
  makeSkill('Archery', 'ARC', 5),
]

describe('SkillSheetLogic', () => {
  it('filters skill names and codes without matching case or surrounding space', () => {
    expect(
      SkillSheetLogic.filterAndSort(skills, '  CARV  ', 'name').map(
        (skill) => skill.code,
      ),
    ).toEqual(['WCR'])
    expect(
      SkillSheetLogic.filterAndSort(skills, 'alc', 'name').map(
        (skill) => skill.code,
      ),
    ).toEqual(['ALC'])
  })

  it('filters skills by tag', () => {
    expect(
      SkillSheetLogic.filterAndSort(skills, 'craft', 'name').map(
        (skill) => skill.code,
      ),
    ).toEqual(['WCR'])
  })

  it('sorts by name without changing the source array', () => {
    expect(
      SkillSheetLogic.filterAndSort(skills, '', 'name').map(
        (skill) => skill.name,
      ),
    ).toEqual(['Alchemy', 'Archery', 'Wood Carving'])
    expect(skills[0]?.name).toBe('Wood Carving')
  })

  it('sorts by descending level and uses name to break ties', () => {
    expect(
      SkillSheetLogic.filterAndSort(skills, '', 'level').map(
        (skill) => skill.name,
      ),
    ).toEqual(['Alchemy', 'Archery', 'Wood Carving'])
  })

  it('sorts by descending streak count and uses name to break ties', () => {
    const streakedSkills: SkillResponse[] = [
      makeSkill('Alchemy', 'ALC', 5, 3),
      makeSkill('Archery', 'ARC', 5, 7),
      makeSkill('Wood Carving', 'WCR', 3, 3),
    ]
    expect(
      SkillSheetLogic.filterAndSort(streakedSkills, '', 'streak').map(
        (skill) => skill.name,
      ),
    ).toEqual(['Archery', 'Alchemy', 'Wood Carving'])
  })

  it('treats a missing streak count as zero when sorting by streak', () => {
    const streakedSkills: SkillResponse[] = [
      makeSkill('Alchemy', 'ALC', 5, 0),
      makeSkill('Archery', 'ARC', 5),
      makeSkill('Blacksmithing', 'BSM', 2),
      makeSkill('Cooking', 'COK', 2, 1),
    ]
    expect(
      SkillSheetLogic.filterAndSort(streakedSkills, '', 'streak').map(
        (skill) => skill.name,
      ),
    ).toEqual(['Cooking', 'Alchemy', 'Archery', 'Blacksmithing'])
  })

  it('applies filtering before streak sorting', () => {
    const streakedSkills: SkillResponse[] = [
      makeSkill('Alchemy', 'ALC', 5, 9),
      makeSkill('Archery', 'ARC', 5, 4),
      makeSkill('Wood Carving', 'WCR', 3, 1),
    ]
    expect(
      SkillSheetLogic.filterAndSort(streakedSkills, 'r', 'streak').map(
        (skill) => skill.name,
      ),
    ).toEqual(['Archery', 'Wood Carving'])
  })
})
