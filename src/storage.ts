import {
  ACHIEVEMENTS,
  XP_PER_LEVEL,
  XP_REWARDS,
  type AppData,
  type BackupData,
  type Category,
  type CategoryFilter,
  type Difficulty,
  type Filter,
  type Quest,
  type View,
} from './types'

export const STORAGE_KEY = 'questboard-data'

export const defaultData = (): AppData => ({
  quests: [],
  xp: 0,
  totalXpEarned: 0,
  unlockedAchievements: [],
  filter: 'Toutes',
  categoryFilter: 'Toutes',
  activeView: 'dashboard',
})

function migrateQuest(raw: Partial<Quest>): Quest {
  return {
    id: raw.id ?? crypto.randomUUID(),
    title: raw.title ?? '',
    description: raw.description ?? '',
    difficulty: (raw.difficulty as Difficulty) ?? 'Facile',
    category: (raw.category as Category) ?? 'Autre',
    completed: raw.completed ?? false,
  }
}

export function getLevel(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1
}

export function getLevelProgress(xp: number): number {
  return (xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100
}

export function getXpInLevel(xp: number): number {
  return xp % XP_PER_LEVEL
}

export function calcTotalXpEarned(quests: Quest[]): number {
  return quests
    .filter((q) => q.completed)
    .reduce((sum, q) => sum + XP_REWARDS[q.difficulty], 0)
}

export function getAdvancedStats(data: AppData) {
  const total = data.quests.length
  const completed = data.quests.filter((q) => q.completed).length
  return {
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    totalXpEarned: data.totalXpEarned,
    totalCreated: total,
  }
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultData()

    const parsed = JSON.parse(raw) as Partial<AppData>
    const quests = (parsed.quests ?? []).map(migrateQuest)
    const xp = parsed.xp ?? 0

    const data: AppData = {
      quests,
      xp,
      totalXpEarned: parsed.totalXpEarned ?? calcTotalXpEarned(quests),
      unlockedAchievements: parsed.unlockedAchievements ?? [],
      filter: (parsed.filter as Filter) ?? 'Toutes',
      categoryFilter: (parsed.categoryFilter as CategoryFilter) ?? 'Toutes',
      activeView: (parsed.activeView as View) ?? 'dashboard',
    }

    return {
      ...data,
      unlockedAchievements: checkAchievements(data.quests, data.xp, data.unlockedAchievements),
    }
  } catch {
    return defaultData()
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function checkAchievements(
  quests: Quest[],
  xp: number,
  current: string[],
): string[] {
  const completed = quests.filter((q) => q.completed).length
  const level = getLevel(xp)
  const unlocked = new Set(current)

  if (completed >= 1) unlocked.add('first-quest')
  if (completed >= 5) unlocked.add('five-quests')
  if (completed >= 10) unlocked.add('ten-quests')
  if (level >= 5) unlocked.add('level-5')

  return ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).map((a) => a.id)
}

export function difficultyClass(difficulty: Difficulty): string {
  const map: Record<Difficulty, string> = {
    Facile: 'difficulty--easy',
    Moyen: 'difficulty--medium',
    Difficile: 'difficulty--hard',
    Épique: 'difficulty--epic',
  }
  return map[difficulty]
}

export function categoryClass(category: Category): string {
  const map: Record<Category, string> = {
    Développement: 'category--dev',
    Formation: 'category--training',
    'Création de contenu': 'category--content',
    Personnel: 'category--personal',
    Autre: 'category--other',
  }
  return map[category]
}

export function createBackup(data: AppData): BackupData {
  return {
    quests: data.quests,
    xp: data.xp,
    totalXpEarned: data.totalXpEarned,
    unlockedAchievements: data.unlockedAchievements,
  }
}

export function parseBackup(raw: unknown): BackupData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Le fichier JSON est invalide ou vide.')
  }

  const parsed = raw as Record<string, unknown>

  if (!Array.isArray(parsed.quests)) {
    throw new Error('Le fichier doit contenir un tableau "quests".')
  }
  if (typeof parsed.xp !== 'number') {
    throw new Error('Le fichier doit contenir un nombre "xp".')
  }

  const quests = parsed.quests.map((q) => migrateQuest(q as Partial<Quest>))
  const totalXpEarned =
    typeof parsed.totalXpEarned === 'number'
      ? parsed.totalXpEarned
      : calcTotalXpEarned(quests)

  return {
    quests,
    xp: parsed.xp,
    totalXpEarned,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? (parsed.unlockedAchievements as string[])
      : [],
  }
}

export function getDemoData(): BackupData {
  const quests: Quest[] = [
    {
      id: 'demo-1',
      title: 'Créer le portfolio professionnel',
      description: 'Concevoir et développer un portfolio moderne avec React et TypeScript.',
      difficulty: 'Épique',
      category: 'Développement',
      completed: true,
    },
    {
      id: 'demo-2',
      title: 'Déployer CreatorHub',
      description: 'Mettre en ligne le dashboard créateur sur Vercel.',
      difficulty: 'Difficile',
      category: 'Développement',
      completed: true,
    },
    {
      id: 'demo-3',
      title: 'Mettre à jour LinkedIn',
      description: 'Actualiser le profil, les projets et la bannière professionnelle.',
      difficulty: 'Facile',
      category: 'Personnel',
      completed: false,
    },
    {
      id: 'demo-4',
      title: 'Apprendre TypeScript avancé',
      description: 'Approfondir les génériques, les utilitaires et les patterns TypeScript.',
      difficulty: 'Moyen',
      category: 'Formation',
      completed: false,
    },
    {
      id: 'demo-5',
      title: 'Finaliser QuestBoard',
      description: 'Compléter le gestionnaire de quêtes RPG pour le portfolio.',
      difficulty: 'Difficile',
      category: 'Développement',
      completed: false,
    },
  ]

  const xp = 350
  const totalXpEarned = 350

  return {
    quests,
    xp,
    totalXpEarned,
    unlockedAchievements: checkAchievements(quests, xp, []),
  }
}

export { XP_REWARDS }
