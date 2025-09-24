import { API_BASE_URL } from './config';
import type { CreateRoomResponse, RoomSettings, RoomSummary } from '../types/api';

interface CreateRoomPayload {
  hostName: string;
  settings: Partial<RoomSettings>;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {})
    }
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message = (data as { error?: string }).error || response.statusText;
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export async function fetchActiveRooms(): Promise<RoomSummary[]> {
  const data = await request<{ rooms: RoomSummary[] }>(`/rooms`);
  return data.rooms;
}

export async function createRoom(payload: CreateRoomPayload): Promise<CreateRoomResponse> {
  return request<CreateRoomResponse>(`/rooms`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
