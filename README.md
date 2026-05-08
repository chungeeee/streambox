# Streambox

A self-hosted, Netflix-style streaming server for your personal media library.

Streambox lets you point a directory full of dramas, movies, comics, music
and novels at a single Next.js app and start streaming them in your browser.
It scans your media folders, generates thumbnails on the fly, remembers where
you stopped watching, and serves video, audio, image and text content
through a unified, dark-themed UI.

## Features

- **Five content categories** — drama, movie, comic, music, and novel, each
  with sensible scan behavior tuned to its file layout.
- **Video player** with WebVTT subtitle support (auto-converted from SRT,
  ASS/SSA, and SMI), resume-from-last-position, keyboard shortcuts, and
  auto-advance to the next episode.
- **Comic viewer** with vertical-scroll page rendering and previous/next
  volume navigation.
- **Novel viewer** with adjustable font size and automatic EUC-KR (CP949)
  detection so legacy Korean text files render correctly.
- **Search** that spans both series titles and individual episode/file names.
- **Netflix-style horizontal-scroll category rows** plus a "Continue Watching"
  rail driven by per-user watch history.
- Thumbnail generation for video (ffmpeg frame capture at 30s) and comics
  (first image of the volume), cached as WebP.
- Account lockout after 5 failed sign-in attempts; admin-approval gate on
  every new account.

## Tech Stack

- **Next.js 15** (App Router) + **React 19**
- **TypeScript**, **Tailwind CSS 4**
- **NextAuth.js** (credentials provider, JWT sessions, 24h fixed expiry)
- **PostgreSQL** for users / series / episodes / watch history
- **Sharp** for image processing, **FFmpeg** for video thumbnails
- **bcryptjs** for password hashing

## Requirements

- Node.js **20+**
- PostgreSQL **14+**
- FFmpeg (only required if you want generated video thumbnails) —
  `apt install ffmpeg` / `brew install ffmpeg`

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create the database and load the schema
createdb ott
psql -d ott -f db/schema.sql

# 3. Configure environment
cp .env.example .env
$EDITOR .env   # set DATABASE_URL, NEXTAUTH_SECRET, MEDIA_ROOT

# 4. Run
npm run dev                       # development on :8080 (hot reload)
# or
npm run build && npm start        # production on :8080
```

Open <http://localhost:8080>, click **Sign up** to create the first
account, then approve it from the database:

```sql
UPDATE users SET is_approved = 'Y' WHERE nickname = 'your_username';
```

Once approved you can sign in. From the header you can run a **Scan** (fast)
or **Deep Scan** (also prunes deleted files) to populate the library.

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | yes | — | PostgreSQL connection string. |
| `NEXTAUTH_SECRET` | yes | — | Random secret for signing JWT session tokens. |
| `NEXTAUTH_URL` | yes | `http://localhost:8080` | Public origin of the app. |
| `MEDIA_ROOT` | yes | `./media` | Absolute path to the media library on this host. |
| `CACHE_DIR` | yes | `./cache` | Directory used to cache generated thumbnails. |
| `COOKIE_SECURE` | no | `true` (production) | Set to `false` for plain HTTP (local dev). |

## Media Folder Layout

Point `MEDIA_ROOT` at a directory laid out like this:

```
{MEDIA_ROOT}/
├── drama/    # one folder per series, files inside are episodes
├── movie/    # one folder per series, or a single video file = its own series
├── comic/    # series folder -> one folder per volume -> image files
├── music/    # series folder, or a single audio file = its own series
└── novel/    # series folder -> one .txt file per volume
```

Episodes are sorted with natural-order numerics, so `episode2.mp4` comes
before `episode10.mp4`. Sub-folders inside a series folder are flattened
during scanning. Subtitle files that share an episode's base name (with
optional `.lang` suffix) are auto-attached.

## Supported File Formats

- **Video** — `mp4`, `mkv`, `avi`, `webm`, `mov`, `wmv`, `flv`
- **Audio** — `mp3`, `flac`, `aac`, `ogg`, `wav`, `m4a`
- **Subtitles** — `srt`, `ass`, `ssa`, `vtt`, `smi`
- **Comic images** — `jpg`, `jpeg`, `png`, `gif`, `webp`, `bmp`
- **Novel** — `txt` (UTF-8, UTF-8 BOM, and EUC-KR/CP949 are auto-detected)

## Creating an Admin User

Sign-ups are blocked from signing in until `is_approved = 'Y'`. To
bootstrap an admin without going through the sign-up form:

```bash
# Generate a bcrypt hash on the command line
node -e "console.log(require('bcryptjs').hashSync('your-password', 12))"
```

Then insert the row directly:

```sql
INSERT INTO users (nickname, password_hash, is_approved)
VALUES ('admin', '<paste-the-hash-here>', 'Y');
```

## Project Structure

```
streambox/
├── db/
│   └── schema.sql           # PostgreSQL DDL
├── public/                  # Static assets
├── src/
│   ├── app/
│   │   ├── api/             # Route handlers (auth, scan, stream, ...)
│   │   ├── login/           # Sign-in / sign-up page
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/          # React components (player, viewers, header, ...)
│   ├── lib/
│   │   ├── shared-auth.ts   # NextAuth credentials provider + register helper
│   │   ├── shared-db.ts     # pg Pool wrapper
│   │   ├── shared-types.ts  # Shared TS interfaces
│   │   ├── scanner.ts       # Filesystem -> DB scan logic
│   │   ├── subtitle.ts      # SRT / ASS / SMI -> WebVTT converters
│   │   ├── thumbnail.ts     # FFmpeg + Sharp thumbnail generation
│   │   └── path-check.ts    # Path-traversal guard
│   └── middleware.ts        # Security headers
├── next.config.ts
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
└── LICENSE
```

## Security Notes

- Passwords are hashed with bcrypt (cost 12).
- Accounts are locked after 5 consecutive failed sign-in attempts and must
  be unlocked by setting `login_failures = 0` in the database.
- Sessions are JWT-based with a fixed 24-hour expiry — no rolling renewal.
- Every API endpoint that touches the filesystem validates the resolved
  path against `MEDIA_ROOT` to prevent path traversal.
- Standard security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `X-XSS-Protection`, `Referrer-Policy`) are emitted by middleware.
- Sign-ups land in an unapproved state and cannot sign in until an admin
  flips `is_approved` to `'Y'`.

## License

[MIT](LICENSE)
