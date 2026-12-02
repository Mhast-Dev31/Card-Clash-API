# Development journey: Card Clash API

Student: Mhax Santy D. De Venecia · Section: 3-2 · Group: Group 2 - Card Clash

One entry per milestone, written as each milestone was completed. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Nov 14, 2026 · Time spent: 2 hours
- Goal: Replace header-based demo authentication with bcrypt password hashing, JWT bearer tokens, and registration/login endpoints.
- What I built: `src/security/password.js`, `src/security/token.js`, `src/middlewares/current-user.js`, `src/errors/db-errors.js`, and `/api/v1/auth/*` endpoints (`POST /register`, `POST /login`, `GET /me`).
- Evidence: PR #1 (`97ea2ed`), commits `d6bf7ca`, `b365765`, `b48c666`.
- Problem I hit: Unmapped unique constraints caused duplicate registrations to return generic `500` responses instead of `409`.
- How I solved it: Implemented constraint detection in `src/errors/db-errors.js` and forced `role: 'PLAYER'` during registration.
- Decision I made and why: Always respond with the identical `401 INVALID_CREDENTIALS` error for unknown school IDs and wrong passwords using `DUMMY_HASH` comparison so login never leaks whether an account exists.
- Changes to my design set: Added `password_hash` and `uq_users_school_id` uniqueness on the `users` table.
- What I would explain to a classmate: Authentication verifies identity via a signed JWT, whereas authorization checks role permissions on protected actions.

## M2 · The question bank
- Dates worked: Nov 19 to Dec 2, 2026 · Time spent: 3 hours
- Goal: Expose paginated, sorted, and filtered question sets, question lists, and validated cover image uploads.
- What I built: `src/validators/question-bank.validator.js`, `src/repositories/question-bank.repository.js`, `src/services/question-bank.service.js`, `src/controllers/question-bank.controller.js`, `src/routes/question-bank.routes.js`, `src/middlewares/upload-cover.js`, and migration `20261120001000-add-week13-constraints-and-cover.js`.
- Evidence: commits `ef74be6`, `0abbae1`, `239f560`.
- Problem I hit: Unvalidated query parameters could break SQL `LIMIT`/`OFFSET`, and early `401`/`403` rejections during multipart cover uploads triggered `ECONNRESET` socket errors before the upload stream drained.
- How I solved it: Wired `pageRules` and whitelisted `sortRules` from `list.validator.js`, added explicit `404` checks with `cover_url` cleanup, and updated `errorHandler` to drain rejected multipart streams cleanly.
- Decision I made and why: Omitted `is_correct` from `GET /question-sets/:id/questions` and restricted cover uploads to `HOST`/`ADMIN` roles to enforce server-side game integrity.
- Changes to my design set: Added `cover_url` to `question_sets` and unique constraints `uq_users_school_id` and `uq_players_session_nickname`.
- What I would explain to a classmate: Never trust raw query sort strings in SQL or expose answer keys in player-facing endpoints.

## M3 · Gameplay
- Dates worked: Nov 20 to Dec 2, 2026 · Time spent: 3 hours
- Goal: Implement transactional game-session creation, seat/nickname enforcement, match start deck dealing, answer scoring, and completion results for the Hub.
- What I built: `src/validators/game-sessions.validator.js`, `src/repositories/game-sessions.repository.js`, `src/services/game-sessions.service.js`, `src/controllers/game-sessions.controller.js`, `src/routes/game-sessions.routes.js`, `src/repositories/results.repository.js`, and the 58-request `postman/card-clash-week-13.postman_collection.json`.
- Evidence: commits `397eeb6`, `3e9fd79`, `b36531f`.
- Problem I hit: Joining a session inserted `players` before `seat` without a transaction, leaving orphan rows when `uq_seat_game_user` failed, and `finishSession` previously hardcoded scores instead of evaluating real gameplay.
- How I solved it: Wrapped join, start, answer evaluation, and finish flows in Sequelize managed transactions, added `POST /game-sessions/:id/answers`, and aggregated real participant statistics into `game_results`.
- Decision I made and why: Checked `gr.final_status = 'COMPLETED'` in `results.repository.js` so players who left before match completion (`INCOMPLETE`) stay visible on the feed without receiving podium ranks.
- Changes to my design set: Added `GET /game-sessions/:id` and `POST /game-sessions/:id/answers` to the session endpoint flow.
- What I would explain to a classmate: Multi-table game state transitions must run inside a single transaction with row locking (`FOR UPDATE`) so partial updates never corrupt leaderboard results.

## M4 · Automated tests and server preparation
- Dates worked: Dec 2, 2026 · Time spent: 2.5 hours
- Goal: Add Jest unit and Supertest HTTP integration suites, harden CORS and Helmet, and configure `<DB_NAME>_test` and Render `DATABASE_URL` deployment support.
- What I built: `tests/setup/global-setup.js`, `tests/setup/helpers.js`, 4 mocked unit test suites, 4 HTTP integration test suites, `src/config/env.js`, `src/config/database.js`, `src/app.js`, `scripts/create-admin.js`, and `render.yaml`.
- Evidence: commits `cf05fb1`, `231f1f0`, `61365e2`, `ee64195`, `1141cf3`, `021b300`, merge `572afc3`.
- Problem I hit: Windows-specific `sequelize.cmd` in test setup would fail on Ubuntu GitHub Actions runners, hardcoded `http://localhost:5173` CORS tests fail under CI's `CORS_ORIGINS`, and `env.js` required `DB_HOST`..`DB_PASSWORD` even when `DATABASE_URL` is supplied by Render.
- How I solved it: Switched `global-setup.js` to cross-platform `npx sequelize-cli`, read `CORS_ORIGINS` dynamically in `hub.api.test.js`, relaxed `DB_*` requirements when `DATABASE_URL` is set, and fixed `new Sequelize(dbConfig.url, dbConfig)` in `src/models/index.js`.
- Decision I made and why: Added `34` unit and integration tests covering auth, pagination, multipart uploads, and full match lifecycles (`95.48%` line coverage at M4) rather than only smoke checks.
- Changes to my design set: Added `DATABASE_URL` and `<DB_NAME>_test` configuration paths and production admin bootstrap script.
- What I would explain to a classmate: Unit tests isolate pure business logic with mocks, while HTTP integration tests exercise middleware, validation, and real PostgreSQL constraints end to end.

## M5 · API documentation and deployment
- Dates worked: Dec 2, 2026 · Time spent: 1.5 hours
- Goal: Publish the OpenAPI 3 specification, Swagger UI, and live Render production deployment.
- What I built: `src/routes/docs.routes.js`, `src/docs/openapi.yaml` (17 documented operations), `tests/api/docs.api.test.js`, live Render Blueprint deployment (`https://card-clash-api-mhast.onrender.com/api/v1`), and updated `README.md`.
- Evidence: commits `b5d68cd`, `e549f94`, `11fb4f1`, `113b9df`, `835ae50`, merge `1342b41`.
- Problem I hit: Criterion N failed with `404 x-render-routing: no-server` until the Render Blueprint was provisioned with production secrets and `main` deployed.
- How I solved it: Created the Blueprint web service and Singapore PostgreSQL database in Render with generated secrets and `ADMIN_SCHOOL_ID`/`ADMIN_PASSWORD`, then verified `/api/v1/health` returned `200` (`database: "up"`).
- Decision I made and why: Kept one authoritative version number in `package.json` (`docs.routes.js` injects `pkg.version` into the OpenAPI spec at startup) so `/health`, `/game-info`, and `/openapi.json` never drift.
- Changes to my design set: Added `/openapi.json` and `/docs/` documentation routes before `currentUser`.
- What I would explain to a classmate: Keeping the OpenAPI specification in version control alongside automated tests ensures interactive docs match real route contracts.

## M6 · The SE1 portfolio and the release
- Dates worked: Dec 3, 2026 · Time spent: 2 hours
- Goal: Generate the schema data dictionary and API reference, draw the six as-built diagrams, and complete the SE1 technical specification, guides, and release changelog.
- What I built: `scripts/make-data-dictionary.js`, `scripts/make-api-reference.js`, `docs/data-dictionary.md`, `docs/api-reference.md`, six PNG diagrams in `docs/diagrams/`, `docs/technical-spec.md`, `docs/user-guide.md`, `docs/se2-handoff.md`, `docs/development-journey.md`, and `CHANGELOG.md`.
- Evidence: `feature/portfolio` commits `80a7015`, `c6bf2e2`, `1608e5b`.
- Problem I hit: Initial generated diagrams showed text overlaps where connectors crossed adjacent boxes and non-ASCII encoding glitches in script output.
- How I solved it: Routed orthogonal connectors cleanly through empty layout gutters, added box padding, enforced UTF-8 encoding, and visually verified every rendered PNG.
- Decision I made and why: Generated `docs/data-dictionary.md` directly from PostgreSQL `information_schema` and `docs/api-reference.md` from `src/docs/openapi.yaml` so documentation reflects the exact migrated schema and live contract.
- Changes to my design set: Finalized all as-built diagrams and SE2 backlog documentation.
- What I would explain to a classmate: Architecture and ERD diagrams belong with the codebase and must match migrations and middleware as built rather than early draft sketches.

## M7 · The Test Report
- Status: Pending SE1 Test Report milestone following portfolio release verification.
