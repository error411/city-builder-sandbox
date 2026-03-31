import { MAP_HEIGHT, MAP_WIDTH } from '../data/constants'
import type { Tile } from '../data/types'

export function createGrid(): Tile[][] {
  const grid: Tile[][] = []

  for (let y = 0; y < MAP_HEIGHT; y++) {
    const row: Tile[] = []

    for (let x = 0; x < MAP_WIDTH; x++) {
      row.push({
        x,
        y,
        zone: 'empty',
        developed: false,
      })
    }

    grid.push(row)
  }

  return grid
}