# GHOSTLAB — Your Digital Workspace

**GHOSTLAB** is a secure, temporary, cross-platform hybrid file-sharing platform combined with a Cartoon Neo-Brutalist developer companion (**SHARE**, **CODE**, **MATRIX**, **DOODLE**, and **TOOLS**).

---

## Workspaces

1. **SHARE** — Ephemeral transfer rooms (5m–24h lifetime, max 5 peers, max 20 files / 2 GB per room, 500 MB per file). Supports WebRTC DataChannel P2P with STUN/TURN detection (`Direct P2P` vs `TURN-relayed`) and private cloud fallback (`S3`, `Supabase Storage`, or local private storage).
2. **CODE** — Searchable programming reference library (`Python`, `SQL`, `C++ / DSA`, `Java`, `Linux`) with real clipboard `GRAB` action.
3. **MATRIX** — Big-O complexity, algorithm comparison table, and networking/CIDR/ports quick reference.
4. **DOODLE** — Private scratchpad stored strictly in browser `localStorage` (never uploaded).
5. **TOOLS** — Safe-parser scientific calculator (`DEG`/`RAD`, trig, logs, memory, keyboard input, zero `eval()`).

---

## Local Development

### 1. Environment
Copy `.env.example` to `.env` and configure secrets for production:
```bash
cp .env.example .env
```

### 2. Backend (FastAPI + SQLAlchemy + Alembic)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 3. Frontend (React + Vite + Tailwind CSS + PWA)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 4. GhostDrop Windows Desktop App (Tauri 2.x)
Requires **Rust** (`rustup`) and **Visual Studio C++ Build Tools** (`Desktop development with C++`) on Windows 10/11:
```bash
cd frontend
npm run tauri dev    # Run desktop app + floating GhostDrop widget
npm run tauri build  # Build Windows installer / executable
```
- Closing the main GhostLab window hides it to the **Windows system tray**.
- The floating **GhostDrop** widget stays on top and accepts native file & folder drag-and-drop from Windows File Explorer.
- Configure your default receiver/room, confirmation prompt, notifications, and Windows startup in **GhostDrop Settings** (`/ghostdrop-settings`).

---

## Testing

### Backend Automated Suite
```bash
cd backend
.venv\Scripts\python.exe -m pytest -v
```
Covers authentication, token revocation, room creation, hashed room codes, 5-member limit, participant revocation, room expiry, file extension/size/magic-byte validation, chunked upload + SHA-256 verification, cleanup worker, and WebSocket + WebRTC signaling auth.

### Frontend Production Build
```bash
cd frontend
npm run build
```

---

## Architecture & Security Notes

- **Room Codes:** High-entropy `GHOST-XXXX-XXXX` codes are returned once at creation and stored only as HMAC-SHA256 hashes (`room_code_hash`).
- **Authorization & Expiry:** Every room, file, download, and WebSocket endpoint verifies active membership and room expiry server-side.
- **File Validation:** Extensions, sizes, and magic-byte signatures are validated server-side; browser-supplied MIME types are never trusted.
- **Cleanup Worker:** An idempotent background worker periodically purges expired/closed room objects and marks metadata deleted.
- **PWA & Browser Limitations:** WebRTC P2P transfers require an active browser tab; mobile browsers (iOS Safari / Android Chrome) may suspend background WebRTC DataChannels when the app is backgrounded or the screen locks. For large files when backgrounding is likely, use **Cloud** or **Automatic** mode.
