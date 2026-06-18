export const INITIAL_ELO = 1000;

// When no opponent rating is known (local / single-player), use the global baseline.
const BASELINE_OPPONENT_ELO = 1000;

export const BAYESIAN_PRIOR_GAMES = 20;
export const BAYESIAN_PRIOR_WIN_RATE = 0.5;

export function kFactor(gamesPlayed: number): number {
  if (gamesPlayed < 20) return 40;
  if (gamesPlayed < 100) return 20;
  return 10;
}

export function updatedElo(currentElo: number, gamesPlayed: number, won: boolean): number {
  const expected = 1 / (1 + Math.pow(10, (BASELINE_OPPONENT_ELO - currentElo) / 400));
  const k = kFactor(gamesPlayed);
  return Math.round(currentElo + k * ((won ? 1 : 0) - expected));
}

export function bayesianWinRate(wins: number, gamesPlayed: number): number {
  return (
    (BAYESIAN_PRIOR_GAMES * BAYESIAN_PRIOR_WIN_RATE + wins) /
    (BAYESIAN_PRIOR_GAMES + gamesPlayed)
  );
}
