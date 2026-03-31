import Phaser from 'phaser'
import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, UI_HEIGHT } from '../data/constants'
import type { Tile, Tool } from '../data/types'
import { createGrid } from '../map/createGrid'

export class GameScene extends Phaser.Scene {
  private grid: Tile[][] = []
  private graphics!: Phaser.GameObjects.Graphics
  private currentTool: Tool = 'road'
  private money = 10000
  private population = 0
  private jobs = 0
  private happiness = 50

  private moneyText!: Phaser.GameObjects.Text
  private popText!: Phaser.GameObjects.Text
  private jobsText!: Phaser.GameObjects.Text
  private happinessText!: Phaser.GameObjects.Text
  private toolText!: Phaser.GameObjects.Text

  private hoverTile: { x: number; y: number } | null = null
  private isPointerDown = false

  constructor() {
    super('GameScene')
  }

  create() {
    this.grid = createGrid()
    this.graphics = this.add.graphics()

    this.createUI()
    this.drawGrid()

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.isPointerDown = true
      this.handlePointerAction(pointer)
    })

    this.input.on('pointerup', () => {
      this.isPointerDown = false
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const tile = this.getTileFromPointer(pointer)

      this.hoverTile = tile

      if (this.isPointerDown) {
        this.handlePointerAction(pointer)
      } else {
        this.drawGrid()
      }
    })

    this.input.keyboard?.on('keydown-ONE', () => this.setTool('road'))
    this.input.keyboard?.on('keydown-TWO', () => this.setTool('residential'))
    this.input.keyboard?.on('keydown-THREE', () => this.setTool('commercial'))
    this.input.keyboard?.on('keydown-FOUR', () => this.setTool('industrial'))
    this.input.keyboard?.on('keydown-FIVE', () => this.setTool('bulldoze'))

    this.time.addEvent({
      delay: 2000,
      loop: true,
      callback: () => {
        this.simulate()
        this.drawGrid()
        this.updateUI()
      },
    })
  }

  private createUI() {
    const uiY = MAP_HEIGHT * TILE_SIZE + 10

    this.moneyText = this.add.text(10, uiY, '', {
      color: '#ffffff',
      fontSize: '18px',
    })

    this.popText = this.add.text(180, uiY, '', {
      color: '#ffffff',
      fontSize: '18px',
    })

    this.jobsText = this.add.text(320, uiY, '', {
      color: '#ffffff',
      fontSize: '18px',
    })

    this.happinessText = this.add.text(440, uiY, '', {
      color: '#ffffff',
      fontSize: '18px',
    })

    this.toolText = this.add.text(10, uiY + 30, '', {
      color: '#ffff88',
      fontSize: '18px',
    })

    this.add.text(300, uiY + 30, '1 Road  2 Res  3 Com  4 Ind  5 Bulldoze', {
      color: '#cccccc',
      fontSize: '16px',
    })

    this.updateUI()
  }

  private setTool(tool: Tool) {
    this.currentTool = tool
    this.updateUI()
  }

  private getTileFromPointer(pointer: Phaser.Input.Pointer) {
    const tileX = Math.floor(pointer.x / TILE_SIZE)
    const tileY = Math.floor(pointer.y / TILE_SIZE)

    if (tileX < 0 || tileX >= MAP_WIDTH || tileY < 0 || tileY >= MAP_HEIGHT) {
      return null
    }

    return { x: tileX, y: tileY }
  }

  private handlePointerAction(pointer: Phaser.Input.Pointer) {
    const tile = this.getTileFromPointer(pointer)

    if (!tile) {
      return
    }

    this.applyTool(tile.x, tile.y)
    this.simulate()
    this.drawGrid()
    this.updateUI()
  }

  private applyTool(x: number, y: number) {
    const tile = this.grid[y][x]

    if (this.currentTool === 'bulldoze') {
      if (tile.zone !== 'empty' || tile.developed) {
        tile.zone = 'empty'
        tile.developed = false
        this.money -= 2
      }

      return
    }

    const costMap: Record<'road' | 'residential' | 'commercial' | 'industrial', number> = {
      road: 10,
      residential: 5,
      commercial: 5,
      industrial: 5,
    }

    const newZone = this.currentTool as 'road' | 'residential' | 'commercial' | 'industrial'
    const cost = costMap[newZone]

    if (tile.zone === newZone) {
      return
    }

    if (this.money < cost) {
      return
    }

    tile.zone = newZone
    tile.developed = false
    this.money -= cost
  }

  private simulate() {
    let population = 0
    let jobs = 0

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.grid[y][x]

        if (
          !tile.developed &&
          (tile.zone === 'residential' ||
            tile.zone === 'commercial' ||
            tile.zone === 'industrial') &&
          this.hasRoadAdjacent(x, y)
        ) {
          if (Math.random() < 0.35) {
            tile.developed = true
          }
        }

        if (tile.developed) {
          if (tile.zone === 'residential') {
            population += 5
          } else if (tile.zone === 'commercial') {
            jobs += 8
          } else if (tile.zone === 'industrial') {
            jobs += 12
          }
        }
      }
    }

    this.population = population
    this.jobs = jobs

    const jobBalance =
      this.population === 0 ? 0 : Math.min(100, Math.floor((this.jobs / this.population) * 100))

    this.happiness = Math.max(25, Math.min(100, 50 + Math.floor((jobBalance - 50) / 2)))

    const income = Math.floor(this.population * 0.8 + this.jobs * 0.3)
    this.money += income
  }

  private hasRoadAdjacent(x: number, y: number) {
    const directions = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]

    for (const [dx, dy] of directions) {
      const nx = x + dx
      const ny = y + dy

      if (nx < 0 || nx >= MAP_WIDTH || ny < 0 || ny >= MAP_HEIGHT) {
        continue
      }

      if (this.grid[ny][nx].zone === 'road') {
        return true
      }
    }

    return false
  }

  private drawGrid() {
    this.graphics.clear()

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.grid[y][x]
        const px = x * TILE_SIZE
        const py = y * TILE_SIZE

        let color = 0x1e1e1e

        if (tile.zone === 'road') color = 0x555555
        if (tile.zone === 'residential') color = tile.developed ? 0x3cb371 : 0x245f3d
        if (tile.zone === 'commercial') color = tile.developed ? 0x4682b4 : 0x2f4f6f
        if (tile.zone === 'industrial') color = tile.developed ? 0xd4a017 : 0x8f6b00

        this.graphics.fillStyle(color, 1)
        this.graphics.fillRect(px, py, TILE_SIZE - 1, TILE_SIZE - 1)

        if (tile.developed) {
          this.graphics.fillStyle(0xffffff, 0.85)
          this.graphics.fillRect(px + 7, py + 7, 10, 10)
        }
      }
    }

    if (this.hoverTile) {
      this.graphics.lineStyle(2, 0xffffff, 0.9)
      this.graphics.strokeRect(
        this.hoverTile.x * TILE_SIZE,
        this.hoverTile.y * TILE_SIZE,
        TILE_SIZE - 1,
        TILE_SIZE - 1,
      )
    }
  }

  private updateUI() {
    this.moneyText.setText(`Money: $${this.money}`)
    this.popText.setText(`Population: ${this.population}`)
    this.jobsText.setText(`Jobs: ${this.jobs}`)
    this.happinessText.setText(`Happiness: ${this.happiness}`)
    this.toolText.setText(`Current Tool: ${this.currentTool}`)
  }
}