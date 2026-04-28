CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) UNIQUE NOT NULL,
  username      VARCHAR(20)  UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  preferred_color VARCHAR(20) DEFAULT 'red',
  preferred_skin  VARCHAR(20) DEFAULT 'standard',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matches (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               INTEGER REFERENCES users(id) ON DELETE SET NULL,
  map_id                VARCHAR(50) NOT NULL,
  mode                  VARCHAR(10) NOT NULL CHECK (mode IN ('local', 'online', 'single')),
  rounds_played         SMALLINT NOT NULL,
  rounds_won_attacker   SMALLINT NOT NULL,
  rounds_won_defender   SMALLINT NOT NULL,
  result                VARCHAR(10) NOT NULL CHECK (result IN ('win', 'loss', 'draw')),
  duration_seconds      INTEGER NOT NULL,
  flagged               BOOLEAN DEFAULT FALSE,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS custom_maps (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name       VARCHAR(100) NOT NULL,
  tiles      JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_matches_user_id ON matches(user_id);
CREATE INDEX IF NOT EXISTS idx_matches_map_mode ON matches(map_id, mode);
