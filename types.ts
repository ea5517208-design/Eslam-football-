
export interface Vector {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  team: 'Home' | 'Away';
  pos: Vector;
  vel: Vector;
  target: Vector;
  isUserControlled: boolean;
  hasBall: boolean;
  speed: number;
  number: number;
  stamina: number; // 0 to 100
  yellowCards: number;
  isSentOff: boolean;
  // Animation states
  moveCycle: number; // For running animation (0 to 1)
  kickAnim: number;  // For kicking animation (frames remaining)
}

export interface Ball {
  pos: Vector;
  vel: Vector;
  radius: number;
  lastTouchBy?: string;
}

export interface GameState {
  scoreHome: number;
  scoreAway: number;
  timeLeft: number;
  isPaused: boolean;
  matchStatus: 'Menu' | 'Playing' | 'Finished' | 'Gallery' | 'Penalty' | 'Foul';
  commentary: string;
}

export enum KeyAction {
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
  SHOOT = 'SHOOT',
  PASS = 'PASS'
}
