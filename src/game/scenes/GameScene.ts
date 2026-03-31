import Phaser from 'phaser'
import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE } from '../data/constants'
import { clearGameSave, loadGame, saveGame } from '../data/save'
import type { Demand, SaveData, Tile, Tool } from '../data/types'
import { createGrid } from '../map/createGrid'

type SimulationSpeed = 1 | 2 | 4

export class GameScene extends Phaser.Scene {
  private grid: Tile[][] = []
  private graphics!: Phaser.GameObjects.Graphics
  private currentTool: Tool = 'road'

  private money = 10000
  private population = 0
  private jobs = 0
  private happiness = 50

  private demand: Demand = {
    residential: 50,
    commercial: 50,
    industrial: 50,
  }

  private isPaused = false
  private simulationSpeed: SimulationSpeed = 1
  private simulationEvent: Phaser.Time.TimerEvent | null = null

  private moneyText!: Phaser.GameObjects.Text
  private popText!: Phaser.GameObjects.Text
  private jobsText!: Phaser.GameObjects.Text
  private happinessText!: Phaser.GameObjects.Text
  private toolText!: Phaser.GameObjects.Text
  private demandText!: Phaser.GameObjects.Text
  private controlsText!: Phaser.GameObjects.Text
  private statusText!: Phaser.GameObjects.Text

  private hoverTile: { x: number; y: number } | null = null
  private isPointerDown = false

  constructor() {
    super('GameScene')
  }

  create() {
    this.grid = createGrid()
    this.tryLoadSave()

    this.graphics = this.add.graphics()

    this.createUI()
    this.drawGrid()
    this.updateUI()
    this.startSimulationTimer()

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

    this.input.keyboard?.on('keydown-S', () => {
      this.persistGame()
      this.flashStatusMessage('Saved')
    })

    this.input.keyboard?.on('keydown-L', () => {
      this.tryLoadSave()
      this.drawGrid()
      this.updateUI()
      this.flashStatusMessage('Loaded')
    })

    this.input.keyboard?.on('keydown-N', () => {
      this.resetGame()
      this.flashStatusMessage('New Game')
    })

    this.input.keyboard?.on('keydown-SPACE', () => {
      this.togglePause()
    })

    this.input.keyboard?.on('keydown-Q', () => {
      this.setSimulationSpeed(1)
    })

    this.input.keyboard?.on('keydown-W', () => {
      this.setSimulationSpeed(2)
    })

    this.input.keyboard?.on('keydown-E', () => {
      this.setSimulationSpeed(4)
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

    this.toolText = this.add.text(10, uiY + 28, '', {
      color: '#ffff88',
      fontSize: '18px',
    })

    this.demandText = this.add.text(220, uiY + 28, '', {
      color: '#aaddff',
      fontSize: '18px',
    })

    this.controlsText = this.add.text(
      10,
      uiY + 52,
      '1-5 Tools | S Save | L Load | N New | Space Pause | Q/W/E Speed',
      {
        color: '#cccccc',
        fontSize: '14px',
      },
    )

    this.statusText = this.add.text(540, uiY + 52, '', {
      color: '#cccccc',
      fontSize: '14px',
    })
  }

  private startSimulationTimer() {
    if (this.simulationEvent) {
      this.simulationEvent.remove(false)
    }

    this.simulationEvent = this.time.addEvent({
      delay: this.getSimulationDelay(),
      loop: true,
      callback: () => {
        if (this.isPaused) {
          return
        }

        this.runSimulationTick()
      },
    })
  }

  private getSimulationDelay() {
    if (this.simulationSpeed === 1) {
      return 2000
    }

    if (this.simulationSpeed === 2) {
      return 1000
    }

    return 500
  }

  private runSimulationTick() {
    this.simulate()
    this.persistGame()
    this.drawGrid()
    this.updateUI()
  }

  private setSimulationSpeed(speed: SimulationSpeed) {
    this.simulationSpeed = speed
    this.startSimulationTimer()
    this.updateUI()
    this.flashStatusMessage(`Speed ${speed}x`)
  }

  private togglePause() {
    this.isPaused = !this.isPaused
    this.updateUI()
    this.flashStatusMessage(this.isPaused ? 'Paused' : 'Running')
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

    const changed = this.applyTool(tile.x, tile.y)

    if (!changed) {
      this.drawGrid()
      return
    }

    this.simulate()
    this.persistGame()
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
        return true
      }

      return false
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
      return false
    }

    if (this.money < cost) {
      return false
    }

    tile.zone = newZone
    tile.developed = false
    this.money -= cost

    return true
  }

  private simulate() {
    this.updateDemand()

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.grid[y][x]

        if (tile.developed) {
          continue
        }

        if (
          tile.zone !== 'residential' &&
          tile.zone !== 'commercial' &&
          tile.zone !== 'industrial'
        ) {
          continue
        }

        if (!this.hasRoadAdjacent(x, y)) {
          continue
        }

        const growthChance = this.getGrowthChance(tile.zone)

        if (Math.random() < growthChance) {
          tile.developed = true
        }
      }
    }

    this.recalculateStats()

    const income = Math.floor(this.population * 0.8 + this.jobs * 0.3)
    this.money += income
  }

  private recalculateStats() {
    let population = 0
    let jobs = 0

    let residentialCount = 0
    let commercialCount = 0
    let industrialCount = 0

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.grid[y][x]

        if (tile.developed) {
          if (tile.zone === 'residential') {
            population += 5
            residentialCount += 1
          } else if (tile.zone === 'commercial') {
            jobs += 8
            commercialCount += 1
          } else if (tile.zone === 'industrial') {
            jobs += 12
            industrialCount += 1
          }
        }
      }
    }

    this.population = population
    this.jobs = jobs

    const jobBalance =
      this.population === 0 ? 50 : Math.min(100, Math.floor((this.jobs / this.population) * 100))

    const industrialPenalty = Math.min(15, industrialCount * 2)
    const commercialBonus = Math.min(10, commercialCount)
    const residentialSupport = Math.min(10, residentialCount)

    this.happiness = Math.max(
      20,
      Math.min(
        100,
        45 +
          Math.floor((jobBalance - 50) / 2) +
          commercialBonus +
          residentialSupport -
          industrialPenalty,
      ),
    )
  }

  private updateDemand() {
    const residentialBase = 50 + Math.floor((this.jobs - this.population) * 1.5)
    const commercialBase =
      40 + Math.floor(this.population * 0.8 - this.countDevelopedZone('commercial') * 6)
    const industrialBase =
      40 + Math.floor(this.population * 0.5 - this.countDevelopedZone('industrial') * 4)

    const happinessBonus = Math.floor((this.happiness - 50) / 2)

    this.demand = {
      residential: this.clampDemand(residentialBase + happinessBonus),
      commercial: this.clampDemand(commercialBase),
      industrial: this.clampDemand(industrialBase - Math.floor(this.happiness / 10)),
    }
  }

  private clampDemand(value: number) {
    return Math.max(0, Math.min(100, value))
  }

  private countDevelopedZone(zone: 'commercial' | 'industrial') {
    let count = 0

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.grid[y][x]

        if (tile.zone === zone && tile.developed) {
          count += 1
        }
      }
    }

    return count
  }

  private getGrowthChance(zone: 'residential' | 'commercial' | 'industrial') {
    const baseChance = 0.05

    if (zone === 'residential') {
      return baseChance + this.demand.residential / 200
    }

    if (zone === 'commercial') {
      return baseChance + this.demand.commercial / 220
    }

    return baseChance + this.demand.industrial / 240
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
    this.toolText.setText(`Tool: ${this.currentTool}`)
    this.demandText.setText(
      `Demand  R:${this.demand.residential}  C:${this.demand.commercial}  I:${this.demand.industrial}`,
    )

    const pauseLabel = this.isPaused ? 'Paused' : 'Running'
    this.statusText.setText(`${pauseLabel} | ${this.simulationSpeed}x`)
  }

  private getSaveData(): SaveData {
    return {
      grid: this.grid,
      money: this.money,
      population: this.population,
      jobs: this.jobs,
      happiness: this.happiness,
      demand: this.demand,
    }
  }

  private persistGame() {
    saveGame(this.getSaveData())
  }

  private tryLoadSave() {
    const save = loadGame()

    if (!save) {
      this.grid = createGrid()
      this.money = 10000
      this.population = 0
      this.jobs = 0
      this.happiness = 50
      this.demand = {
        residential: 50,
        commercial: 50,
        industrial: 50,
      }
      return
    }

    this.grid = save.grid
    this.money = save.money
    this.population = save.population
    this.jobs = save.jobs
    this.happiness = save.happiness
    this.demand = save.demand
  }

  private resetGame() {
    clearGameSave()
    this.grid = createGrid()
    this.money = 10000
    this.population = 0
    this.jobs = 0
    this.happiness = 50
    this.demand = {
      residential: 50,
      commercial: 50,
      industrial: 50,
    }
    this.isPaused = false
    this.simulationSpeed = 1
    this.startSimulationTimer()
    this.drawGrid()
    this.updateUI()
  }

  private flashStatusMessage(message: string) {
    const currentStatus = this.isPaused ? 'Paused' : 'Running'
    this.statusText.setText(`${message} | ${currentStatus} | ${this.simulationSpeed}x`)

    this.time.delayedCall(1200, () => {
      this.updateUI()
    })
  }
}