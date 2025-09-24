export type AnswerType = 'yes' | 'no' | 'maybe';

export interface RoomSettings {
  maxPlayers: number;
  maxQuestions: number;
  categories: string[];
  allowMaybe: boolean;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
}

export interface QuestionEntry {
  id: string;
  playerId: string;
  playerName: string;
  question: string;
  answer: AnswerType;
  explanation?: string;
  createdAt: number;
}

export type RoomStatus = 'waiting' | 'active' | 'finished';

export interface RoomSummary {
  id: string;
  status: RoomStatus;
  settings: RoomSettings;
  createdAt: number;
  playerCount: number;
}

export interface PublicRoomState {
  id: string;
  settings: RoomSettings;
  status: RoomStatus;
  players: Player[];
  questions: QuestionEntry[];
  createdAt: number;
  remainingQuestions: number;
  secretRevealed: boolean;
  winnerId?: string;
  winningGuess?: string;
  secretWord?: string;
  finalGuessUsed: boolean;
  finalGuessAllowed: boolean;
  questionLimitReached: boolean;
}

export interface CreateRoomResponse {
  roomId: string;
  playerId: string;
  room: PublicRoomState;
}

export interface ApiErrorResponse {
  error: string;
}

export interface GuessResult {
  correct: boolean;
  playerId: string;
  playerName: string;
  guess: string;
  secretWord?: string;
  winnerId?: string;
}
