# Changelog

All notable changes to the Card Clash API are documented in this file.

## 1.1.0 - 2026-12-15

### Added
- Full question bank CRUD endpoints (`POST /api/v1/question-sets`, `GET /api/v1/question-sets/:id`, `PATCH /api/v1/question-sets/:id`, `DELETE /api/v1/question-sets/:id`, and `POST /api/v1/question-sets/:id/questions`) with `HOST`/`ADMIN` authorization and transactional choice validation.
- Keyword search filter (`?search=`) on `GET /api/v1/question-sets`.

## 1.0.0 - 2026-12-03

### Added
- SE1 technical specification, data dictionary, API reference, user guide, SE2 handoff, development journey, and six as-built architecture and UML diagrams.
- OpenAPI 3 specification (`src/docs/openapi.yaml`) and interactive Swagger UI at `/api/v1/docs/` and `/api/v1/openapi.json`.
- Live Render Blueprint deployment (`render.yaml`) and production admin bootstrap script (`scripts/create-admin.js`).
- Automated unit (`jest.mock`) and HTTP integration (`supertest`) test suite with CORS, Helmet, and `DATABASE_URL` test/production configuration.
- Question bank pagination, sorting, filtering, and PNG/JPEG cover uploads (`POST /api/v1/question-sets/:id/cover`).
- Game session lifecycle endpoints (`POST /game-sessions`, `GET /game-sessions/:id`, `POST /game-sessions/:id/players`, `POST /game-sessions/:id/start`, `POST /game-sessions/:id/answers`, `POST /game-sessions/:id/finish`).
- JWT authentication (`POST /auth/register`, `POST /auth/login`, `GET /auth/me`) with bcrypt password hashing and database constraint error mapping.
- Library Game Hub endpoints (`GET /health`, `GET /game-info`, `GET /results`) backed by 20 PostgreSQL tables and idempotent seed data.
