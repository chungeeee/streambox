-- =====================================================
-- OTT Cloud — database schema
-- PostgreSQL 14+
-- =====================================================

-- Users table (independent — single-service auth).
CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    nickname        VARCHAR(50) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    is_approved     CHAR(1) DEFAULT 'N' CHECK (is_approved IN ('Y', 'N')),
    login_failures  INT DEFAULT 0,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- OTT schema
-- =====================================================
CREATE SCHEMA IF NOT EXISTS ott;

CREATE TABLE IF NOT EXISTS ott.categories (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(50) NOT NULL,
    folder_path  TEXT NOT NULL
);

INSERT INTO ott.categories (name, display_name, folder_path) VALUES
    ('drama', 'Drama', 'drama'),
    ('movie', 'Movie', 'movie'),
    ('comic', 'Comic', 'comic'),
    ('music', 'Music', 'music'),
    ('novel', 'Novel', 'novel')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS ott.series (
    id            SERIAL PRIMARY KEY,
    category_id   INT REFERENCES ott.categories(id),
    title         VARCHAR(255) NOT NULL,
    folder_path   TEXT NOT NULL UNIQUE,
    thumb_path    TEXT,
    episode_count INT DEFAULT 0,
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ott.episodes (
    id            SERIAL PRIMARY KEY,
    series_id     INT REFERENCES ott.series(id) ON DELETE CASCADE,
    title         VARCHAR(255) NOT NULL,
    file_path     TEXT NOT NULL UNIQUE,
    file_size     BIGINT,
    duration      INT,
    subtitle_path TEXT,
    episode_num   INT,
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ott.watch_history (
    id          SERIAL PRIMARY KEY,
    user_id     INT REFERENCES users(id) ON DELETE CASCADE,
    episode_id  INT REFERENCES ott.episodes(id) ON DELETE CASCADE,
    position    INT DEFAULT 0,
    watched_at  TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, episode_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_episodes_series ON ott.episodes(series_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_user ON ott.watch_history(user_id);
CREATE INDEX IF NOT EXISTS idx_series_category ON ott.series(category_id);
