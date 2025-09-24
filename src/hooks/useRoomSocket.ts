'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from '../lib/config';
import type { GuessResult, Player, PublicRoomState, QuestionEntry } from '../types/api';

type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

interface JoinRoomOptions {
  playerId?: string;
  name?: string;
}

interface AskQuestionResult {
  entry: QuestionEntry;
  room?: PublicRoomState;
}

interface GuessSecretResult {
  result: GuessResult;
  room?: PublicRoomState;
}

interface UseRoomSocketReturn {
  room: PublicRoomState | null;
  player: Player | null;
  questions: QuestionEntry[];
  joinRoom: (options: JoinRoomOptions) => Promise<Player>;
  askQuestion: (question: string) => Promise<AskQuestionResult>;
  submitGuess: (guess: string) => Promise<GuessSecretResult>;
  connectionState: ConnectionState;
  lastError: string | null;
  lastGuessResult: GuessResult | null;
}

export function useRoomSocket(roomId: string | undefined): UseRoomSocketReturn {
  const socketRef = useRef<Socket | null>(null);
  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [questions, setQuestions] = useState<QuestionEntry[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastGuessResult, setLastGuessResult] = useState<GuessResult | null>(null);

  const ensureSocket = useCallback(() => {
    if (!roomId) {
      throw new Error('Room id is required');
    }

    if (!socketRef.current) {
      socketRef.current = io(API_BASE_URL, {
        transports: ['websocket']
      });

      socketRef.current.on('connect_error', (err) => {
        setLastError(err.message);
        setConnectionState('error');
      });

      socketRef.current.on('room:update', (state: PublicRoomState) => {
        setRoom(state);
        setQuestions(state.questions);
      });

      socketRef.current.on('room:question', (entry: QuestionEntry) => {
        setQuestions((current) => {
          const exists = current.some((item) => item.id === entry.id);
          if (exists) {
            return current;
          }
          return [...current, entry];
        });
      });

      socketRef.current.on('room:guess-result', (result: GuessResult) => {
        setLastGuessResult(result);
      });
    }

    return socketRef.current;
  }, [roomId]);

  const joinRoom = useCallback(async (options: JoinRoomOptions) => {
    if (!roomId) {
      throw new Error('Missing room id');
    }
    const socket = ensureSocket();
    if (!socket) {
      throw new Error('Socket not available');
    }

    setConnectionState('connecting');
    setLastError(null);

    return new Promise<Player>((resolve, reject) => {
      socket.emit(
        'room:join',
        { roomId, ...options },
        (response: { success: boolean; error?: string; room?: PublicRoomState; player?: Player }) => {
          if (!response?.success || !response.player || !response.room) {
            const message = response?.error || 'Failed to join room';
            setConnectionState('error');
            setLastError(message);
            reject(new Error(message));
            return;
          }

          setRoom(response.room);
          setPlayer(response.player);
          setQuestions(response.room.questions);
          setConnectionState('connected');
          resolve(response.player);
        }
      );
    });
  }, [ensureSocket, roomId]);

  const askQuestion = useCallback(async (question: string) => {
    if (!roomId) {
      throw new Error('Missing room id');
    }

    const socket = ensureSocket();
    if (!socket) {
      throw new Error('Socket not available');
    }

    if (!player) {
      throw new Error('Join the room before asking questions');
    }

    return new Promise<AskQuestionResult>((resolve, reject) => {
      socket.emit(
        'room:ask-question',
        { roomId, playerId: player.id, question },
        (response: { success: boolean; error?: string; entry?: QuestionEntry; room?: PublicRoomState }) => {
          if (!response?.success || !response.entry) {
            const message = response?.error || 'Question failed';
            setLastError(message);
            reject(new Error(message));
            return;
          }

          setQuestions((current) => {
            const exists = current.some((item) => item.id === response.entry!.id);
            return exists ? current : [...current, response.entry!];
          });

          if (response.room) {
            setRoom(response.room);
          }

          resolve({ entry: response.entry, room: response.room });
        }
      );
    });
  }, [ensureSocket, player, roomId]);

  const submitGuess = useCallback(async (guess: string) => {
    if (!roomId) {
      throw new Error('Missing room id');
    }

    const socket = ensureSocket();
    if (!socket) {
      throw new Error('Socket not available');
    }

    if (!player) {
      throw new Error('Join the room before submitting guesses');
    }

    return new Promise<GuessSecretResult>((resolve, reject) => {
      socket.emit(
        'room:submit-guess',
        { roomId, playerId: player.id, guess },
        (response: { success: boolean; error?: string; result?: GuessResult; room?: PublicRoomState }) => {
          if (!response?.success || !response.result) {
            const message = response?.error || 'Guess failed';
            setLastError(message);
            reject(new Error(message));
            return;
          }

          setLastGuessResult(response.result);

          if (response.room) {
            setRoom(response.room);
          }

          resolve({ result: response.result, room: response.room });
        }
      );
    });
  }, [ensureSocket, player, roomId]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnectionState('idle');
    };
  }, [roomId]);

  return {
    room,
    player,
    questions,
    joinRoom,
    askQuestion,
    submitGuess,
    connectionState,
    lastError,
    lastGuessResult
  };
}
