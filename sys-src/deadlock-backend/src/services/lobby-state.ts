export interface LobbyPlayer {
  id: string
  name: string
  status: 'connected' | 'ready'
}

export interface Lobby {
  players: LobbyPlayer[]
  matchStarted: boolean
  name: string
  isPrivate: boolean
  password?: string
}

export const lobbies = new Map<string, Lobby>()

// Tracks restart votes per lobby; cleared once both players have voted or lobby dissolves
export const restartVotes = new Map<string, Set<string>>()

// ── Ranked matchmaking state (in-memory) ──────────────────────────────────────
// Kept in-memory like `lobbies`. Encapsulated behind these helpers so a later
// move to a shared store (e.g. Redis for horizontal scaling) stays local.
// NOTE: until that shared store exists, this assumes a SINGLE backend instance.
// Running multiple instances behind a load balancer would give each its own
// queue, so matchmaking across instances would silently never match.

import type { QueueEntry } from './matchmaking'

// A queued player, including the display name used to seat them into a lobby.
export interface RankedQueueEntry extends QueueEntry {
  name: string
}

// Players currently waiting for a ranked match.
export const rankedQueue: RankedQueueEntry[] = []

// How many recent opponents to remember per player (the "last N games" window).
const RECENT_OPPONENT_WINDOW = 3

// Per-user list of their most recent opponent userIds (newest first).
export const recentOpponents = new Map<string, string[]>()

function pushOpponent(userId: string, opponentId: string): void {
  const existing = recentOpponents.get(userId) ?? []
  const next = [opponentId, ...existing.filter(id => id !== opponentId)]
  recentOpponents.set(userId, next.slice(0, RECENT_OPPONENT_WINDOW))
}

// Record that two players just played each other (symmetric).
export function recordOpponents(a: string, b: string): void {
  pushOpponent(a, b)
  pushOpponent(b, a)
}

// True if a and b have played each other within the recent-opponent window.
export function haveRecentlyPlayed(a: string, b: string): boolean {
  return (recentOpponents.get(a)?.includes(b) ?? false)
    || (recentOpponents.get(b)?.includes(a) ?? false)
}

// ── Ranked lobby registry ─────────────────────────────────────────────────────
// Tracks lobbyIds of matches that were legitimately started through the ranked
// queue. POST /api/matches cross-references this set so is_ranked cannot be
// spoofed by a client that never went through the ranked socket flow.
// Each entry expires after 2 h — long enough to cover any real match duration.
const RANKED_LOBBY_TTL = 2 * 60 * 60 * 1000

export const rankedLobbyIds = new Set<string>()

export function registerRankedLobby(lobbyId: string): void {
  rankedLobbyIds.add(lobbyId)
  setTimeout(() => rankedLobbyIds.delete(lobbyId), RANKED_LOBBY_TTL).unref()
}

// Monotonic counter for generating default room names ("Room#1", "Room#2", …)
let _lobbyCounter = 0
export function nextLobbyNumber(): number {
  return ++_lobbyCounter
}
