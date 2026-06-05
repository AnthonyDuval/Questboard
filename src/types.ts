export const DIFFICULTIES = ['Facile', 'Moyen', 'Difficile', 'Épique'] as const
export const FILTERS = ['Toutes', 'Actives', 'Terminées'] as const
export const CATEGORIES = ['Développement', 'Formation', 'Création de contenu', 'Personnel', 'Autre'] as const
export const VIEWS = ['dashboard', 'quests', 'achievements'] as const

export type Difficulty = (typeof DIFFICULTIES)[number]
export type Filter = (typeof FILTERS)[number]
export type Category = (typeof CATEGORIES)[number]
export type CategoryFilter = Category | 'Toutes'
export type View = (typeof VIEWS)[number]

export interface Quest {
  id: string
  title: string
  description: string
  difficulty: Difficulty
  category: Category
  completed: boolean
}

export interface Achievement {
  id: string
  title: string
  description: string
}

export interface AppData {
  quests: Quest[]
  xp: number
  totalXpEarned: number
  unlockedAchievements: string[]
  filter: Filter
  categoryFilter: CategoryFilter
  activeView: View
}

export interface BackupData {
  quests: Quest[]
  xp: number
  totalXpEarned: number
  unlockedAchievements: string[]
}

export const XP_REWARDS: Record<Difficulty, number> = {
  Facile: 25,
  Moyen: 50,
  Difficile: 100,
  Épique: 250,
}

export const XP_PER_LEVEL = 500

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-quest', title: 'Première quête', description: 'Terminer ta première quête' },
  { id: 'five-quests', title: 'Aventurier', description: 'Terminer 5 quêtes' },
  { id: 'ten-quests', title: 'Héros confirmé', description: 'Terminer 10 quêtes' },
  { id: 'level-5', title: 'Niveau 5', description: 'Atteindre le niveau 5' },
]
