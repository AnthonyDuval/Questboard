import { useEffect, useMemo, useRef, useState } from 'react'
import {
  categoryClass,
  checkAchievements,
  createBackup,
  difficultyClass,
  getAdvancedStats,
  getDemoData,
  getLevel,
  getLevelProgress,
  getXpInLevel,
  loadData,
  parseBackup,
  saveData,
  XP_REWARDS,
} from './storage'
import {
  ACHIEVEMENTS,
  CATEGORIES,
  DIFFICULTIES,
  FILTERS,
  VIEWS,
  XP_PER_LEVEL,
  type AppData,
  type Category,
  type CategoryFilter,
  type Difficulty,
  type Filter,
  type View,
} from './types'
import './App.css'

const VIEW_LABELS: Record<View, string> = {
  dashboard: 'Dashboard',
  quests: 'Quêtes',
  achievements: 'Succès',
}

function App() {
  const [data, setData] = useState<AppData>(loadData)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('Facile')
  const [category, setCategory] = useState<Category>('Développement')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [xpToast, setXpToast] = useState<number | null>(null)

  useEffect(() => {
    saveData(data)
  }, [data])

  const level = getLevel(data.xp)
  const levelProgress = getLevelProgress(data.xp)
  const xpInLevel = getXpInLevel(data.xp)
  const activeQuests = data.quests.filter((q) => !q.completed).length
  const completedQuests = data.quests.filter((q) => q.completed).length
  const advancedStats = getAdvancedStats(data)

  const filteredQuests = useMemo(() => {
    return data.quests.filter((quest) => {
      const matchStatus =
        data.filter === 'Toutes' ||
        (data.filter === 'Actives' && !quest.completed) ||
        (data.filter === 'Terminées' && quest.completed)

      const matchCategory =
        data.categoryFilter === 'Toutes' || quest.category === data.categoryFilter

      return matchStatus && matchCategory
    })
  }, [data.quests, data.filter, data.categoryFilter])

  const setView = (view: View) => {
    setData((prev) => ({ ...prev, activeView: view }))
  }

  const setFilter = (filter: Filter) => {
    setData((prev) => ({ ...prev, filter }))
  }

  const setCategoryFilter = (categoryFilter: CategoryFilter) => {
    setData((prev) => ({ ...prev, categoryFilter }))
  }

  const showActionMessage = (type: 'success' | 'error', text: string) => {
    setActionMessage({ type, text })
    setTimeout(() => setActionMessage(null), 4000)
  }

  const showXpToast = (amount: number) => {
    setXpToast(amount)
    setTimeout(() => setXpToast(null), 2500)
  }

  const addQuest = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) return

    setData((prev) => ({
      ...prev,
      quests: [
        {
          id: crypto.randomUUID(),
          title: trimmedTitle,
          description: description.trim(),
          difficulty,
          category,
          completed: false,
        },
        ...prev.quests,
      ],
    }))
    setTitle('')
    setDescription('')
    setDifficulty('Facile')
    setCategory('Développement')
  }

  const completeQuest = (id: string) => {
    const quest = data.quests.find((q) => q.id === id)
    if (!quest || quest.completed) return

    const xpGain = XP_REWARDS[quest.difficulty]
    showXpToast(xpGain)

    setData((prev) => {
      const quests = prev.quests.map((q) =>
        q.id === id ? { ...q, completed: true } : q,
      )
      const xp = prev.xp + xpGain
      const totalXpEarned = prev.totalXpEarned + xpGain
      const unlockedAchievements = checkAchievements(quests, xp, prev.unlockedAchievements)

      return { ...prev, quests, xp, totalXpEarned, unlockedAchievements }
    })
  }

  const deleteQuest = (id: string) => {
    setData((prev) => {
      const quest = prev.quests.find((q) => q.id === id)
      const xpLoss = quest?.completed ? XP_REWARDS[quest.difficulty] : 0
      const quests = prev.quests.filter((q) => q.id !== id)
      const xp = Math.max(0, prev.xp - xpLoss)
      const unlockedAchievements = checkAchievements(quests, xp, prev.unlockedAchievements)

      return { ...prev, quests, xp, unlockedAchievements }
    })
  }

  const loadDemo = () => {
    const hasData = data.quests.length > 0 || data.xp > 0
    if (hasData) {
      const confirmed = window.confirm(
        'Charger l\'aventure de démonstration va remplacer vos données actuelles. Continuer ?',
      )
      if (!confirmed) return
    }

    const demo = getDemoData()
    setData((prev) => ({
      ...prev,
      quests: demo.quests,
      xp: demo.xp,
      totalXpEarned: demo.totalXpEarned,
      unlockedAchievements: demo.unlockedAchievements,
      activeView: 'dashboard',
    }))
    showActionMessage('success', 'Aventure de démonstration chargée.')
  }

  const exportJson = () => {
    const backup = createBackup(data)
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'questboard-backup.json'
    link.click()
    URL.revokeObjectURL(url)
    showActionMessage('success', 'Fichier questboard-backup.json téléchargé.')
  }

  const triggerImport = () => {
    fileInputRef.current?.click()
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string) as unknown
        const backup = parseBackup(parsed)

        const confirmed = window.confirm(
          'Importer ce fichier va remplacer vos quêtes, XP et succès. Continuer ?',
        )
        if (!confirmed) return

        setData((prev) => ({
          ...prev,
          quests: backup.quests,
          xp: backup.xp,
          totalXpEarned: backup.totalXpEarned,
          unlockedAchievements: checkAchievements(
            backup.quests,
            backup.xp,
            backup.unlockedAchievements,
          ),
          activeView: 'dashboard',
        }))
        showActionMessage('success', 'Import réussi.')
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Le fichier JSON est invalide.'
        showActionMessage('error', message)
      }
    }
    reader.onerror = () => {
      showActionMessage('error', 'Impossible de lire le fichier sélectionné.')
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const navItems = VIEWS.map((view) => (
    <button
      key={view}
      type="button"
      className={`nav__item${data.activeView === view ? ' nav__item--active' : ''}`}
      onClick={() => setView(view)}
    >
      {VIEW_LABELS[view]}
    </button>
  ))

  return (
    <div className="app">
      <div className="app__glow app__glow--gold" aria-hidden="true" />
      <div className="app__glow app__glow--purple" aria-hidden="true" />

      {xpToast !== null && (
        <div className="xp-toast" role="status" aria-live="polite">
          +{xpToast} XP
        </div>
      )}

      <aside className="sidebar">
        <div className="sidebar__brand">
          <h1 className="sidebar__title">QuestBoard</h1>
          <p className="sidebar__tagline">Journal de quêtes RPG</p>
        </div>
        <nav className="sidebar__nav">{navItems}</nav>
        <div className="sidebar__level">
          <span className="sidebar__level-label">Niveau</span>
          <span className="sidebar__level-value">{level}</span>
        </div>
      </aside>

      <div className="shell">
        <nav className="mobile-nav" aria-label="Navigation">{navItems}</nav>

        <header className="topbar">
          <h2 className="topbar__title">{VIEW_LABELS[data.activeView]}</h2>
          <p className="topbar__subtitle">
            Crée, suis et termine tes quêtes pour gagner de l&apos;expérience.
          </p>
        </header>

        <main className="main">
          {data.activeView === 'dashboard' && (
            <div className="view view--fade">
              <section className="stats">
                <article className="stat-card">
                  <span className="stat-card__icon" aria-hidden="true">⚔️</span>
                  <span className="stat-card__label">Niveau</span>
                  <span className="stat-card__value">{level}</span>
                </article>
                <article className="stat-card stat-card--gold">
                  <span className="stat-card__icon" aria-hidden="true">✨</span>
                  <span className="stat-card__label">XP totale</span>
                  <span className="stat-card__value">{data.xp}</span>
                </article>
                <article className="stat-card">
                  <span className="stat-card__icon" aria-hidden="true">📜</span>
                  <span className="stat-card__label">Quêtes actives</span>
                  <span className="stat-card__value">{activeQuests}</span>
                </article>
                <article className="stat-card">
                  <span className="stat-card__icon" aria-hidden="true">🏆</span>
                  <span className="stat-card__label">Quêtes terminées</span>
                  <span className="stat-card__value">{completedQuests}</span>
                </article>
              </section>

              <section className="stats stats--advanced">
                <article className="stat-card">
                  <span className="stat-card__icon" aria-hidden="true">📊</span>
                  <span className="stat-card__label">Taux de complétion</span>
                  <span className="stat-card__value">{advancedStats.completionRate}%</span>
                </article>
                <article className="stat-card stat-card--gold">
                  <span className="stat-card__icon" aria-hidden="true">💎</span>
                  <span className="stat-card__label">XP totale gagnée</span>
                  <span className="stat-card__value">{advancedStats.totalXpEarned}</span>
                </article>
                <article className="stat-card">
                  <span className="stat-card__icon" aria-hidden="true">🗂️</span>
                  <span className="stat-card__label">Quêtes créées</span>
                  <span className="stat-card__value">{advancedStats.totalCreated}</span>
                </article>
              </section>

              <section className="panel quick-actions">
                <h3 className="panel__title">Actions rapides</h3>
                <p className="panel__desc">
                  Charge une aventure de démo, exporte ou importe tes données.
                </p>
                <div className="quick-actions__buttons">
                  <button type="button" className="btn btn--secondary" onClick={loadDemo}>
                    Charger une aventure de démonstration
                  </button>
                  <button type="button" className="btn btn--secondary" onClick={exportJson}>
                    Exporter JSON
                  </button>
                  <button type="button" className="btn btn--secondary" onClick={triggerImport}>
                    Importer JSON
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="quick-actions__file"
                    onChange={handleImportFile}
                    aria-hidden="true"
                    tabIndex={-1}
                  />
                </div>
                {actionMessage && (
                  <p className={`action-message action-message--${actionMessage.type}`} role="status">
                    {actionMessage.text}
                  </p>
                )}
              </section>

              <section className="panel panel--xp">
                <div className="xp-header">
                  <h3 className="panel__title">Progression</h3>
                  <span className="xp-header__info">
                    {xpInLevel} / {XP_PER_LEVEL} XP — Niveau {level}
                  </span>
                </div>
                <div className="progress-bar progress-bar--xp">
                  <div className="progress-bar__fill" style={{ width: `${levelProgress}%` }} />
                </div>
                <p className="panel__desc">
                  Prochain niveau dans {XP_PER_LEVEL - xpInLevel} XP.
                </p>
              </section>

              <section className="panel">
                <h3 className="panel__title">Derniers succès</h3>
                {data.unlockedAchievements.length === 0 ? (
                  <p className="empty">Aucun succès débloqué pour le moment.</p>
                ) : (
                  <ul className="achievement-list achievement-list--compact">
                    {ACHIEVEMENTS.filter((a) => data.unlockedAchievements.includes(a.id))
                      .slice(-3)
                      .map((a) => (
                        <li key={a.id} className="achievement-item achievement-item--unlocked">
                          <span className="achievement-item__icon" aria-hidden="true">🏅</span>
                          <div>
                            <span className="achievement-item__title">{a.title}</span>
                            <span className="achievement-item__desc">{a.description}</span>
                          </div>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {data.activeView === 'quests' && (
            <div className="view view--fade">
              <section className="panel">
                <h3 className="panel__title">Nouvelle quête</h3>
                <form className="form" onSubmit={addQuest}>
                  <input
                    type="text"
                    className="input"
                    placeholder="Titre de la quête..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <textarea
                    className="input input--textarea"
                    placeholder="Description de la quête..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                  <div className="form__row">
                    <select
                      className="select"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    >
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {d} — +{XP_REWARDS[d]} XP
                        </option>
                      ))}
                    </select>
                    <select
                      className="select"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as Category)}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn--primary">
                    Ajouter la quête
                  </button>
                </form>

                <div className="filters">
                  <span className="filters__label">Statut</span>
                  {FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`filter-btn${data.filter === f ? ' filter-btn--active' : ''}`}
                      onClick={() => setFilter(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <div className="filters">
                  <span className="filters__label">Catégorie</span>
                  <button
                    type="button"
                    className={`filter-btn${data.categoryFilter === 'Toutes' ? ' filter-btn--active' : ''}`}
                    onClick={() => setCategoryFilter('Toutes')}
                  >
                    Toutes
                  </button>
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`filter-btn${data.categoryFilter === c ? ' filter-btn--active' : ''}`}
                      onClick={() => setCategoryFilter(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <ul className="quest-list">
                  {filteredQuests.length === 0 && (
                    <li className="empty">Aucune quête à afficher.</li>
                  )}
                  {filteredQuests.map((quest) => (
                    <li
                      key={quest.id}
                      className={`quest-item${quest.completed ? ' quest-item--done' : ''}`}
                    >
                      <div className="quest-item__body">
                        <div className="quest-item__head">
                          <h4 className="quest-item__title">{quest.title}</h4>
                          <div className="quest-item__badges">
                            <span className={`category ${categoryClass(quest.category)}`}>
                              {quest.category}
                            </span>
                            <span className={`difficulty ${difficultyClass(quest.difficulty)}`}>
                              {quest.difficulty}
                            </span>
                          </div>
                        </div>
                        {quest.description && (
                          <p className="quest-item__desc">{quest.description}</p>
                        )}
                        <span className="quest-item__xp">+{XP_REWARDS[quest.difficulty]} XP</span>
                      </div>
                      <div className="quest-item__actions">
                        {!quest.completed && (
                          <button
                            type="button"
                            className="btn btn--success"
                            onClick={() => completeQuest(quest.id)}
                          >
                            Terminer
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--danger"
                          onClick={() => deleteQuest(quest.id)}
                        >
                          Supprimer
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {data.activeView === 'achievements' && (
            <div className="view view--fade">
              <section className="panel">
                <h3 className="panel__title">Succès</h3>
                <p className="panel__desc">
                  {data.unlockedAchievements.length} / {ACHIEVEMENTS.length} succès débloqués
                </p>
                <ul className="achievement-list">
                  {ACHIEVEMENTS.map((a) => {
                    const unlocked = data.unlockedAchievements.includes(a.id)
                    return (
                      <li
                        key={a.id}
                        className={`achievement-item${unlocked ? ' achievement-item--unlocked' : ' achievement-item--locked'}`}
                      >
                        <span className="achievement-item__icon" aria-hidden="true">
                          {unlocked ? '🏅' : '🔒'}
                        </span>
                        <div>
                          <span className="achievement-item__title">{a.title}</span>
                          <span className="achievement-item__desc">{a.description}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default App
