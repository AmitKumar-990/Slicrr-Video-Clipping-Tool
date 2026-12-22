# Slicrr

[Open Slicrr, the free online video splitter](https://slicrr.pages.dev/)

**One video. Endless possibilities.**

Slicrr is a full-stack video splitting web application that allows users
to upload long videos, divide them into smaller clips of configurable
duration, preview generated clips and download them individually or
as a ZIP archive.

## Features

- Drag-and-drop video uploads
- MP4, MOV and MKV support
- Maximum upload size of 500 MB
- Maximum video duration of 60 minutes
- Custom clip duration between 30 and 300 seconds
- Video metadata extraction
- Interactive video timeline
- Automatic clip calculation
- Background video processing
- Real-time processing progress
- Clip thumbnail generation
- Individual clip downloads
- Selected and bulk ZIP downloads
- Processing cancellation and retry
- Guest project history
- Dark and light themes
- Sample video library

## Tech Stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- CSS3
- React Router
- Axios
- TanStack Query
- Lucide React

### Backend

- Node.js
- Express.js
- TypeScript
- FFmpeg
- FFprobe
- Multer
- Zod
- Pino
- Helmet
- Archiver
- Express Rate Limit

### Database and Storage

- Local filesystem and JSON storage for development
- PostgreSQL integration
- Drizzle ORM
- Node PostgreSQL (pg)
- Cloudflare R2 (planned)

### Development Tools

- npm Workspaces
- ESLint
- Prettier
- Vitest
- Playwright
- GitHub Actions

## Installation

### Prerequisites

- Node.js 22.12+ or Node.js 24 LTS
- npm
- FFmpeg
- FFprobe

### 1. Install FFmpeg on Windows

```powershell
winget install --id Gyan.FFmpeg -e
```

Restart your terminal after installation.

### 2. Verify Dependencies

```bash
node -v
npm -v
ffmpeg -version
ffprobe -version
```

### 3. Install Project Dependencies

Open the project root containing package.json.

```bash
npm ci
```

### 4. Configure Environment Variables

Copy `.env.example` to `.env`.

```powershell
Copy-Item .env.example .env
```

Configure the following values for local development.

```env
DATABASE_URL=
LOCAL_PREVIEW=1
PORT=3000
DATA_DIR=.data
SESSION_SECRET=
FFMPEG_PATH=ffmpeg
FFPROBE_PATH=ffprobe
```

### 5. Build the Application

```bash
npm run build
```

### 6. Start the Backend

Open the first terminal.

```bash
npm run dev
```

### 7. Start the Background Worker

Open a second terminal in the project root.

```bash
npm run worker
```

### 8. Open the Application

http://localhost:3000

Keep both terminals running while using Slicrr.

## Available Scripts

| Command | Description |
|---------|-------------|
| npm ci | Install dependencies |
| npm run dev | Start application server |
| npm run worker | Start background worker |
| npm run build | Build frontend and package source |
| npm run typecheck | Check TypeScript |
| npm run lint | Run ESLint |
| npm test | Run automated tests |
| npm run migrate | Apply database migration |
| npm run package:source | Generate source ZIP |

## Application Workflow

```mermaid
flowchart TD
    A[Upload Video] --> B[Validate Video]
    B --> C[Extract Metadata using FFprobe]
    C --> D[Open Video Editor]
    D --> E[Select Clip Duration]
    E --> F[Create Processing Job]
    F --> G[Background Worker]
    G --> H[FFmpeg Video Processing]
    H --> I[Generate Clips and Thumbnails]
    I --> J[Preview Generated Clips]
    J --> K[Download MP4 or ZIP]
```

## API Endpoints

Base URL:

```text
http://localhost:3000/api
```

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Check API availability |
| POST | /videos | Upload a video |
| POST | /samples/:key | Load a sample video |
| GET | /jobs | Retrieve guest projects |
| GET | /jobs/:id | Retrieve job details |
| GET | /jobs/:id/source | Stream original video |
| POST | /jobs/:id/start | Start or retry splitting |
| POST | /jobs/:id/cancel | Cancel processing |
| GET | /jobs/:id/clips/:file | Retrieve clip or thumbnail |
| GET | /jobs/:id/zip | Download all clips |
| GET | /jobs/:id/zip?clips=0,2 | Download selected clips |

### Start Processing

```http
POST /api/jobs/:id/start
Content-Type: application/json
```

```json
{
  "seconds": 60
}
```

### Health Check

```http
GET /api/health
```

```json
{
  "ok": true
}
```

## Data Storage

Slicrr currently supports local development without
an external database.

```text
.data/
├── session-key
└── job-id/
    ├── job.json
    ├── source
    └── run-id/
        ├── 0.mp4
        ├── 0.jpg
        ├── 1.mp4
        └── 1.jpg
```

| Data | Storage |
|------|---------|
| Uploaded videos | Local filesystem |
| Generated clips | Local filesystem |
| Thumbnails | Local filesystem |
| Job metadata | JSON files or PostgreSQL |
| Guest identity | Signed HTTP-only cookies |
| Theme preference | Browser localStorage |

## Database Configuration

Neon PostgreSQL is recommended for production.

1. Create a Neon PostgreSQL project.
2. Obtain the database connection string.
3. Update the environment configuration.
4. Run database migrations.
5. Restart the backend and worker.

```env
DATABASE_URL=YOUR_NEON_CONNECTION_STRING
LOCAL_PREVIEW=0
SESSION_SECRET=YOUR_SECURE_RANDOM_SECRET
```

```bash
npm run migrate
```

The PostgreSQL implementation requires live integration
testing before production deployment.

## Video Processing

Slicrr uses FFmpeg and FFprobe for video processing.

| Property | Specification |
|----------|---------------|
| Maximum file size | 500 MB |
| Maximum duration | 60 minutes |
| Minimum clip duration | 30 seconds |
| Maximum clip duration | 300 seconds |
| Default clip duration | 60 seconds |
| Input formats | MP4, MOV, MKV |
| Output format | MP4 |
| Video codec | H.264 |
| Audio codec | AAC |
| Thumbnail format | JPEG |

The final partial clip is preserved.

For example, a 125-second video split into 60-second
segments produces three clips.

- Clip 1 — 60 seconds
- Clip 2 — 60 seconds
- Clip 3 — 5 seconds

## Security

- File extension validation
- FFprobe media validation
- File size restrictions
- Video duration restrictions
- Guest ownership verification
- HTTP-only signed cookies
- API rate limiting
- Helmet security headers
- Restricted FFmpeg protocols
- Environment-based configuration

Never commit `.env`, `.data` or private credentials
to version control.

## Testing

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Browser smoke tests are available in the docs directory
and require Python Playwright and Chromium.

## Uploads and contributions

The public limit is 500,000,000 bytes and 60 minutes. Above 99 MB the browser sends 8 MB parts to a single API instance. The server stages the file on disk, validates it, then stores large media as authenticated Cloudinary video segments. When stream copying is incompatible or a segment is too large, the server converts the stored copy to H.264/AAC. Interrupted sessions expire after 20 minutes of inactivity. A server restart requires a fresh upload. Keep enough temporary disk space for the source and in-progress clips. Check storage and delivery quotas before promoting large uploads.

The Contribute dialog shows a demo until you add a real PNG at `frontend/public/contribute-qr.png` and rebuild. Check the recipient and avoid including private information in the image.

## Project lifetime and public pages

New guest projects expire after 24 hours. Account projects and imported guest projects expire seven days from upload. Existing records without an expiration time stay available. Owners can delete an idle project from the editor or My projects. A deletion hides it immediately. Cleanup removes the project directory, tracked Cloudinary media and then the database row. Pending rows retry after storage failures.

Render and local preview run cleanup at startup and every 30 minutes. For a separate PostgreSQL deployment, set `SLICRR_CLEANUP=1` on the API service. Use separate development credentials and storage. Manual deletion also triggers cleanup.

Set these optional public build variables on Cloudflare Pages, then redeploy.

- `VITE_SUPPORT_EMAIL` overrides the default contact address to /privacy and /terms. Review both pages before launch.
- `VITE_GA_MEASUREMENT_ID` takes a GA4 web stream ID beginning with G-. When blank, tracking stays off. With an ID, visitors can opt in on public pages and withdraw via Analytics settings. Disable automatic history-based page views in the stream to avoid duplicate counts.

## Current Limitations

- No password recovery
- Limited mobile responsiveness
- No resumable multipart uploads
- No implemented AI features
- Local preview supports one background worker
- Video processing depends on available CPU resources
- Source playback depends on browser codec support
- Production database integration requires verification
- Dependency security advisories require review

## Future Upgrades

### User Experience

- Fully responsive mobile layout
- Redesigned video editor
- Improved interactive timeline
- Custom clip boundaries
- Download history

### Authentication

- User registration
- Email and password login
- Google authentication
- Account settings
- Cross-device project history

### AI Features

- Automatic subtitle generation
- Silence detection
- Scene detection
- Viral clip detection
- AI thumbnail generation
- Automatic hashtag generation
- Video description generation
- Automatic vertical shorts creation

### Infrastructure

- Verified Neon PostgreSQL integration
- Cloudflare R2 storage
- Resumable uploads
- Multiple background workers
- Production monitoring
- Automated deployment

## Recommended Production Architecture

| Service | Platform |
|---------|----------|
| Frontend | Vercel |
| Backend | Render |
| Background Worker | Render |
| Database | Neon PostgreSQL |
| Object Storage | Cloudflare R2 |
| Authentication | Better Auth |
| Version Control | GitHub |
| CI/CD | GitHub Actions |

Separate backend and worker deployments require shared
media storage and authenticated access.

## Troubleshooting

### FFmpeg ENOENT

Install FFmpeg and restart your terminal.

```powershell
winget install --id Gyan.FFmpeg -e
```

### Video Processing Stuck

Ensure the background worker is running.

```bash
npm run worker
```

### UI Changes Not Appearing

Rebuild the application and refresh the browser.

```bash
npm run build
```

### Server Unavailable

Verify the configured port and start the server.

```bash
npm run dev
```

## Project Status

**Version:** 0.1.0

**Development Stage:** Working MVP

Core video splitting, preview and downloads are implemented.
Production infrastructure, authentication and AI features
are under development.

💡 Author
Amit
Built with ❤️ using React, TypeScript, Node.js & FFmpeg