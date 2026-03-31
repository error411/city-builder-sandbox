import type { SaveData } from './types'

const SAVE_KEY = 'city-builder-sandbox-save'

export function saveGame(data: SaveData) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data))
}

export function loadGame(): SaveData | null {
  const raw = localStorage.getItem(SAVE_KEY)

  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw) as SaveData
  } catch (error) {
    console.error('Failed to parse save data:', error)
    return null
  }
}

export function clearGameSave() {
  localStorage.removeItem(SAVE_KEY)
}