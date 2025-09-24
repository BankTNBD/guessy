'use client';

import Image from 'next/image';
import type { ReactElement } from 'react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';
import { ThemeToggle } from '@/components/ThemeToggle';
import { createRoom, fetchActiveRooms } from '../lib/api';
import type { RoomSummary } from '../types/api';

const DEFAULT_MAX_PLAYERS = 8;
const DEFAULT_MAX_QUESTIONS = 20;

export default function LandingPage(): ReactElement {
  const router = useRouter();
  const [hostName, setHostName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(DEFAULT_MAX_PLAYERS);
  const [maxQuestions, setMaxQuestions] = useState(DEFAULT_MAX_QUESTIONS);
  const [categoriesInput, setCategoriesInput] = useState('Animals, Objects');
  const [allowMaybe, setAllowMaybe] = useState(true);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(
    () =>
      categoriesInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    [categoriesInput]
  );

  const loadRooms = async () => {
    try {
      setLoadingRooms(true);
      const activeRooms = await fetchActiveRooms();
      setRooms(activeRooms);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    loadRooms();
    const interval = setInterval(loadRooms, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hostName.trim()) {
      setError('Please provide your display name.');
      return;
    }

    try {
      setCreatingRoom(true);
      setError(null);
      const payload = {
        hostName: hostName.trim(),
        settings: {
          maxPlayers,
          maxQuestions,
          categories,
          allowMaybe
        }
      };

      const response = await createRoom(payload);

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          `q20-player-${response.roomId}`,
          JSON.stringify({ playerId: response.playerId, name: hostName.trim() })
        );
      }

      router.push(`/rooms/${response.roomId}`);
    } catch (err) {
      setError((err as Error).message || 'Failed to create room');
    } finally {
      setCreatingRoom(false);
    }
  };

  const roomCountText = rooms.length === 0 ? 'No active rooms right now.' : `${rooms.length} active room(s)`;

  return (
    <div className={styles.page}>
      <header className={styles.brandBar}>
        <div className={styles.brandMark}>
          <Image src="/logo.svg" alt="Guessy logo" width={48} height={48} priority />
          <span className={styles.brandText}>Guessy</span>
        </div>
        <div className={styles.brandActions}>
          <ThemeToggle />
        </div>
      </header>

      <div className={styles.hero}>
        <h1>Guessy - The Ultimate 20 Questions Game</h1>
        <p>
          Spin up a Guessy room, invite friends, and go head-to-head in a classic yes-or-no guessing game. Set question limits, choose categories, and keep every round exciting and fresh.
        </p>
      </div>

      <div className={styles.content}>
        <form className={styles.card} onSubmit={handleCreateRoom}>
          <h2>Create a Guessy room</h2>

          <div className={styles.formGroup}>
            <label htmlFor="hostName">Display name</label>
            <input
              id="hostName"
              className={styles.input}
              placeholder="My lovely name"
              value={hostName}
              onChange={(event) => setHostName(event.target.value)}
              maxLength={32}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="categories">Categories</label>
            <input
              id="categories"
              className={styles.input}
              value={categoriesInput}
              onChange={(event) => setCategoriesInput(event.target.value)}
              placeholder="Animals, Movies, Gadgets"
            />
            <span className={styles.helperText}>Comma-separated list to influence the secret word.</span>
          </div>

          <div className={`${styles.formGroup} ${styles.inlineInputs}`}>
            <div>
              <label htmlFor="maxPlayers">Max players</label>
              <input
                id="maxPlayers"
                className={styles.input}
                type="number"
                min={2}
                max={16}
                value={maxPlayers}
                onChange={(event) => setMaxPlayers(Number(event.target.value))}
              />
            </div>
            <div>
              <label htmlFor="maxQuestions">Max questions</label>
              <input
                id="maxQuestions"
                className={styles.input}
                type="number"
                min={5}
                max={40}
                value={maxQuestions}
                onChange={(event) => setMaxQuestions(Number(event.target.value))}
              />
            </div>
          </div>

          <div className={styles.checkboxRow}>
            <input
              id="allowMaybe"
              type="checkbox"
              checked={allowMaybe}
              onChange={(event) => setAllowMaybe(event.target.checked)}
            />
            <label htmlFor="allowMaybe">Allow to answer &ldquo;Maybe&rdquo;</label>
          </div>

          <button type="submit" className={styles.submitButton} disabled={creatingRoom}>
            {creatingRoom ? 'Creating room…' : 'Create & Join'}
          </button>

          {error && <div className={styles.error}>{error}</div>}
        </form>

        <div className={styles.card}>
          <h2>Active rooms</h2>
          <p className={styles.helperText}>{loadingRooms ? 'Refreshing…' : roomCountText}</p>

          {rooms.length === 0 ? (
            <div className={styles.emptyState}>
              <p>No rooms yet. Be the first to start a challenge!</p>
            </div>
          ) : (
            <div className={styles.roomList}>
              {rooms.map((room) => (
                <button
                  key={room.id}
                  className={styles.roomCard}
                  type="button"
                  onClick={() => router.push(`/rooms/${room.id}`)}
                >
                  <div className={styles.roomHeader}>
                    <span className={styles.roomId}>{room.id}</span>
                    <span
                      className={`${styles.statusBadge} ${
                        room.status === 'waiting'
                          ? styles.statusWaiting
                          : room.status === 'finished'
                            ? styles.statusFinished
                            : styles.statusActive
                      }`}
                    >
                      {room.status}
                    </span>
                  </div>
                  <div className={styles.roomMeta}>
                    <div>
                      Players: {room.playerCount} / {room.settings.maxPlayers}
                    </div>
                    <div>Questions remaining: {room.settings.maxQuestions}</div>
                    {room.settings.categories.length > 0 && (
                      <div>Categories: {room.settings.categories.join(', ')}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          <button className={styles.refreshButton} type="button" onClick={loadRooms} disabled={loadingRooms}>
            {loadingRooms ? 'Refreshing…' : 'Refresh rooms'}
          </button>
        </div>
      </div>
    </div>
  );
}
