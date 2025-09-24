'use client';

import Image from 'next/image';
import type { ReactElement } from 'react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import styles from './room.module.css';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useRoomSocket } from '@/hooks/useRoomSocket';
import type { QuestionEntry } from '@/types/api';

function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function localStorageKey(roomId: string): string {
  return `q20-player-${roomId}`;
}

function sortQuestions(questions: QuestionEntry[]): QuestionEntry[] {
  return [...questions].sort((a, b) => b.createdAt - a.createdAt);
}

export default function RoomPage(): ReactElement {
  const params = useParams<{ roomId: string }>();
  const roomId = Array.isArray(params?.roomId) ? params?.roomId[0] : params?.roomId;
  const router = useRouter();
  const {
    room,
    player,
    joinRoom,
    askQuestion,
    submitGuess,
    questions,
    connectionState,
    lastError,
    lastGuessResult
  } = useRoomSocket(roomId);
  const [nameInput, setNameInput] = useState('');
  const [questionInput, setQuestionInput] = useState('');
  const [guessInput, setGuessInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [asking, setAsking] = useState(false);
  const [guessing, setGuessing] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [attemptedAutoJoin, setAttemptedAutoJoin] = useState(false);

  const finalGuessAllowed = room?.finalGuessAllowed ?? false;
  const finalGuessUsed = room?.finalGuessUsed ?? false;
  const secretWord = room?.secretWord;

  useEffect(() => {
    if (!roomId || attemptedAutoJoin || typeof window === 'undefined') {
      return;
    }

    setAttemptedAutoJoin(true);
    const raw = window.localStorage.getItem(localStorageKey(roomId));
    if (!raw) {
      return;
    }
    try {
      const stored = JSON.parse(raw) as { playerId?: string; name?: string };
      if (stored.name) {
        setNameInput(stored.name);
      }
      if (stored.playerId) {
        setJoining(true);
        joinRoom({ playerId: stored.playerId })
          .catch(() => {
            window.localStorage.removeItem(localStorageKey(roomId));
            setClientError('We could not reconnect you. Please join again.');
          })
          .finally(() => setJoining(false));
      }
    } catch {
      window.localStorage.removeItem(localStorageKey(roomId));
    }
  }, [attemptedAutoJoin, joinRoom, roomId]);

  useEffect(() => {
    if (player && typeof window !== 'undefined' && roomId) {
      window.localStorage.setItem(
        localStorageKey(roomId),
        JSON.stringify({ playerId: player.id, name: player.name })
      );
    }
  }, [player, roomId]);

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomId) {
      setClientError('Room not found.');
      return;
    }
    if (!nameInput.trim()) {
      setClientError('Please choose a display name.');
      return;
    }

    try {
      setClientError(null);
      setJoining(true);
      await joinRoom({ name: nameInput.trim() });
    } catch (err) {
      setClientError((err as Error).message);
    } finally {
      setJoining(false);
    }
  };

  const handleAskQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!questionInput.trim()) {
      return;
    }
    try {
      setAsking(true);
      await askQuestion(questionInput.trim());
      setQuestionInput('');
    } catch (err) {
      setClientError((err as Error).message);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmitGuess = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guessInput.trim()) {
      return;
    }
    if (!finalGuessAllowed) {
      setClientError('Final answer can only be checked after reaching the question limit.');
      return;
    }
    if (finalGuessUsed) {
      setClientError('Final answer has already been submitted.');
      return;
    }
    try {
      setGuessing(true);
      setClientError(null);
      const { result } = await submitGuess(guessInput.trim());
      if (result.correct) {
        alert('🎉 Congratulations! You guessed the secret correctly.');
      }
      setGuessInput('');
    } catch (err) {
      setClientError((err as Error).message);
    } finally {
      setGuessing(false);
    }
  };

  const sortedQuestions = useMemo(() => sortQuestions(questions), [questions]);

  if (!roomId) {
    return <div className={styles.page}>Room not found.</div>;
  }

  const statusClass = room
    ? room.status === 'waiting'
      ? styles.statusWaiting
      : room.status === 'finished'
        ? styles.statusFinished
        : styles.statusActive
    : '';

  if (!player) {
    const roomStatus = room?.status ?? connectionState;
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.topBar}>
            <div className={styles.topHeader}>
              <div className={styles.brandRow}>
                <Image src="/logo.svg" alt="Guessy logo" width={36} height={36} priority />
                <span className={styles.brandText}>Guessy</span>
              </div>
              <ThemeToggle />
            </div>
            <div className={styles.metaRow}>
              <span>Room {roomId}</span>
              <span>Status: {roomStatus}</span>
            </div>
          </div>

          <div className={`${styles.card} ${styles.joinCard}`}>
            <h2>Join room {roomId}</h2>
            <p>Enter your name to hop into the game. Your session reconnects automatically if you refresh.</p>
            <form onSubmit={handleJoin}>
              <input
                className={styles.input}
                placeholder="Player name"
                value={nameInput}
                maxLength={32}
                onChange={(event) => setNameInput(event.target.value)}
              />
              <button className={styles.primaryButton} type="submit" disabled={joining}>
                {joining ? 'Joining…' : 'Join room'}
              </button>
            </form>
            {(clientError || lastError) && <div className={styles.error}>{clientError || lastError}</div>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.topBar}>
          <div className={styles.topHeader}>
            <div className={styles.brandRow}>
              <Image src="/logo.svg" alt="Guessy logo" width={36} height={36} priority />
              <span className={styles.brandText}>Guessy</span>
            </div>
            <ThemeToggle />
          </div>
          <div className={styles.roomTitle}>
            <span className={styles.roomId}>{room?.id ?? roomId}</span>
            <span className={`${styles.statusBadge} ${statusClass}`}>
              {room?.status ?? connectionState}
            </span>
            {room?.status === 'finished' ? (
              <button
                type="button"
                className={styles.homeButton}
                onClick={() => router.push('/')}
              >
                Back to lobby
              </button>
            ) : null}
          </div>
          <div className={styles.metaRow}>
            <span>Remaining questions: {room?.remainingQuestions ?? '—'}</span>
            <span>
              Players: {room?.players.length ?? 0} / {room?.settings.maxPlayers ?? '—'}
            </span>
            <span>Max questions: {room?.settings.maxQuestions ?? '—'}</span>
          </div>
          {room?.settings.categories.length ? (
            <div className={styles.categories}>
              {room.settings.categories.map((category) => (
                <span className={styles.categoryBadge} key={category}>
                  {category}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className={styles.layout}>
          <div className={`${styles.card} ${styles.actionCard}`}>
            <h2>Ask</h2>
            <form className={styles.askForm} onSubmit={handleAskQuestion}>
              <input
                className={styles.askInput}
                placeholder="Ask a yes/no question"
                value={questionInput}
                onChange={(event) => setQuestionInput(event.target.value)}
                maxLength={160}
                disabled={asking || room?.status === 'finished'}
              />
              <button
                className={styles.askButton}
                type="submit"
                disabled={asking || !questionInput.trim() || room?.status === 'finished'}
              >
                {asking ? 'Asking…' : 'Ask'}
              </button>
            </form>

            {(clientError || lastError) && <div className={styles.error}>{clientError || lastError}</div>}

            <form className={styles.guessForm} onSubmit={handleSubmitGuess}>
              <input
                className={styles.guessInput}
                placeholder="Make your final guess"
                value={guessInput}
                onChange={(event) => setGuessInput(event.target.value)}
                maxLength={80}
                disabled={guessing || !finalGuessAllowed}
              />
              <button
                className={styles.guessButton}
                type="submit"
                disabled={guessing || !guessInput.trim() || !finalGuessAllowed}
              >
                {guessing ? 'Checking…' : 'Check answer'}
              </button>
            </form>

            {finalGuessUsed && (
              <div className={styles.guessHint}>Final answer already submitted.</div>
            )}

            {!finalGuessUsed && finalGuessAllowed && (
              <div className={styles.guessHint}>
                You can submit a final answer at any time. Choose wisely&mdash;you only get one shot.
              </div>
            )}

            {lastGuessResult && (
              <div className={styles.guessResult}>
                <strong>{lastGuessResult.playerName}</strong> guessed &ldquo;{lastGuessResult.guess}&rdquo; —{' '}
                {lastGuessResult.correct ? 'correct!' : 'not quite.'}{' '}
                The secret was {lastGuessResult.secretWord}.
              </div>
            )}

            {room?.secretRevealed && secretWord && !lastGuessResult && (
              <div className={styles.guessResult}>The secret was {secretWord}.</div>
            )}

            <div className={styles.questionList}>
              {sortedQuestions.length === 0 ? (
                <div>No questions yet. Start the game with something clever!</div>
              ) : (
                sortedQuestions.map((item) => (
                  <div className={styles.questionItem} key={item.id}>
                    <div className={styles.questionHeader}>
                      <span>{item.playerName}</span>
                      <span
                        className={`${styles.answerBadge} ${
                          item.answer === 'yes'
                            ? styles.answerYes
                            : item.answer === 'no'
                              ? styles.answerNo
                              : styles.answerMaybe
                        }`}
                      >
                        {item.answer}
                      </span>
                    </div>
                    <div className={styles.questionText}>{item.question}</div>
                    <div className={styles.metaRow}>
                      <span>Asked at {formatTimestamp(item.createdAt)}</span>
                      {item.explanation ? <span className={styles.explanation}>{item.explanation}</span> : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className={styles.card}>
            <h2>Players</h2>
            <div className={styles.playersList}>
              {(room?.players || []).map((p) => (
                <div className={styles.playerItem} key={p.id}>
                  <span className={styles.playerName}>
                    {p.name} {p.isHost ? '(Host)' : ''}
                  </span>
                  <span
                    className={`${styles.playerStatus} ${
                      p.connected ? styles.playerStatusOnline : styles.playerStatusOffline
                    }`}
                  >
                    {p.connected ? 'online' : 'offline'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
