# SE2 handoff: building the Card Clash frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | https://card-clash-api-mhast.onrender.com/api/v1 |
| Base URL (local) | http://localhost:3001/api/v1 |
| Contract | Hub Contract v1.3; OpenAPI JSON at `/api/v1/openapi.json`, Swagger UI at `/api/v1/docs/` |
| CORS | Add the deployed SE2 frontend origin (no trailing slash) to `CORS_ORIGINS` in Render |
| Login | Store the JWT from `POST /auth/login` safely, send `Authorization: Bearer <token>`, and redirect to login on `401` |
| First request | Render free-tier services sleep after inactivity and take up to 60 seconds to wake; display a loading indicator on initial calls |

## Screens and the endpoints they use

| Screen | Endpoints |
|---|---|
| Login and registration | `POST /auth/login`, `POST /auth/register`, `GET /auth/me` |
| Question bank and covers | `GET /question-sets`, `POST /question-sets`, `GET /question-sets/:id`, `PATCH /question-sets/:id`, `DELETE /question-sets/:id`, `GET /question-sets/:id/questions`, `POST /question-sets/:id/questions`, `POST /question-sets/:id/cover` |
| Match lobby | `POST /game-sessions`, `GET /game-sessions/:id`, `POST /game-sessions/:id/players`, `POST /game-sessions/:id/start` |
| Active question round | `GET /question-sets/:id/questions`, `POST /game-sessions/:id/answers`, `POST /game-sessions/:id/finish` |
| Match results & Hub feed | `GET /results` (Hub key only, server-side) and `GET /game-sessions/:id` |

## Known limits and the SE2 backlog

1. Add dedicated API flows and UI for Power Cards (`power_cards`, `participant_power_cards`), revival aid requests (`aid_requests`, `revivals`), and comeback challenges (`comeback_challenges`, `comeback_cards`).
2. Add `TEAM` mode team-creation and teammate pairing endpoints on top of `participants` and `participant_members`.
3. Add `GET`/`PATCH`/`DELETE` management endpoints for individual questions and choices if hosts need fine-grained per-question editing.
4. Add real-time lobby and round state synchronization using WebSockets or short-interval polling.
5. Configure persistent object storage (such as S3 or Cloudinary) if uploaded question-set covers must survive Render free-tier container restarts.
