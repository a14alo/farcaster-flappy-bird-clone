export interface Bird {
  x: number;
  y: number;
  velocity: number;
  radius: number;
}

export interface Pipe {
  x: number;
  topHeight: number;
  bottomY: number;
  gap: number;
  passed: boolean;
}

export interface GameState {
  bird: Bird;
  pipes: Pipe[];
  score: number;
  isPlaying: boolean;
  gameOver: boolean;
}

export interface FarcasterUser {
  fid: number;
  username?: string;
  displayName?: string;
  pfpUrl?: string;
  bio?: string;
  location?: {
    placeId: string;
    description: string;
  };
}
