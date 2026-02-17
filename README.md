# Real.ai (Zero-Install Mode)

This version runs **without `npm install`**.

## Run

```bash
npm run dev
```

Open: `http://localhost:3000`

## Stack in this mode

- Backend: Node.js built-in `http` server (`server.js`) with in-memory data.
- Frontend: React + ReactDOM + Babel + Tailwind loaded from CDN.

## Notes

- No local npm dependencies are required.
- Data is in-memory and resets whenever the server restarts.
- API routes are available under `/api/*`.
- Health check: `GET /api/health`
