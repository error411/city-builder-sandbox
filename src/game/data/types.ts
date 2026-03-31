export type Tool = 'road' | 'residential' | 'commercial' | 'industrial' | 'bulldoze'

export type ZoneType = 'empty' | 'road' | 'residential' | 'commercial' | 'industrial'

export type Tile = {
  x: number
  y: number
  zone: ZoneType
  developed: boolean
}