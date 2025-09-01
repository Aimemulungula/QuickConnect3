# QuickConnect Web (Vite + React)

## Setup
1. `npm install`
2. Create `.env` file with `VITE_API_URL=http://localhost:8080` (or your deployed server URL).
3. `npm run dev`

## Notes
- The **QuickConnect** tab routes to the main dashboard (`/`) per your request.
- Real-time **calls** use WebRTC with STUN servers and Socket.io for signaling.  For production, add a TURN service (e.g., Twilio or self-hosted coturn) to ensure connectivity behind strict NATs.
- **Events** use your backend proxy to Eventbrite (set `EVENTBRITE_TOKEN` on the server).
