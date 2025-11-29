export enum GamePhase {
  LOBBY = 'LOBBY',
  IDLE = 'IDLE',      // Waiting for host to read question / unlock
  ACTIVE = 'ACTIVE',  // Buzzers are open
  LOCKED = 'LOCKED'   // Someone buzzed
}

export interface Player {
  id: string;
  name: string;
  score: number;
  isConnected: boolean;
}

export interface GameState {
  phase: GamePhase;
  players: Player[];
  buzzedPlayerId: string | null;
  excludedPlayerIds: string[]; // Players who got it wrong this round
}

export type MessageType = 'JOIN' | 'WELCOME' | 'BUZZ' | 'UPDATE_STATE' | 'KICK' | 'RESET_ROUND' | 'PARTIAL_RESET' | 'KEEP_ALIVE';

export interface PeerMessage {
  type: MessageType;
  payload?: any;
}

export interface Question {
  text: string;
  answer: string;
  category: string;
}