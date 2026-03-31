import Phaser from 'phaser'
import './style.css'
import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE, UI_HEIGHT } from './game/data/constants'
import { GameScene } from './game/scenes/GameScene'

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: MAP_WIDTH * TILE_SIZE,
  height: MAP_HEIGHT * TILE_SIZE + UI_HEIGHT,
  parent: 'app',
  backgroundColor: '#111111',
  scene: [GameScene],
}

new Phaser.Game(config)