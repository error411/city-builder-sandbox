export type Tool = 'road' | 'residential' | 'commercial' | 'industrial' | 'bulldoze'

export type ZoneType = 'empty' | 'road' | 'residential' | 'commercial' | 'industrial'

export type Tile = {
  x: number
  y: number
  zone: ZoneType
  developed: boolean
}

export type Demand = {
  residential: number
  commercial: number
  industrial: number
}

export type SaveData = {
  grid: Tile[][]
  money: number
  population: number
  jobs: number
  happiness: number
  demand: Demand
}