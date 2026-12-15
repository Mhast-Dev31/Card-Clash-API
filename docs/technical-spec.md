# Technical specification: Card Clash API

Version 1.0.0, SE1 final build. Developer: Mhax Santy D. De Venecia (Mhast-Dev31), BSCS 3-2. Group: Group 2 - Card Clash.

## 1. Purpose and scope

Card Clash is a multiplayer educational trivia card game for the SorSU Bulan Campus library. Players register accounts, join match lobbies, answer timed questions to earn points while preserving HP, and compete for top leaderboard rankings. Hosts and administrators manage question sets, questions, covers, and match progression, while the Library Game Hub polls finished match results via a protected API key. SE1 delivers the complete PostgreSQL schema, REST API, automated tests, OpenAPI documentation, and Render deployment; SE2 will build the browser frontend client.

## 2. Architecture

![Architecture](diagrams/architecture.png)

Each HTTP request under `/api/v1` enters `src/app.js`, passes `helmet`, `cors` (`CORS_ORIGINS`), `morgan`, `express.json()`, and static `/uploads` handling, then flows through `src/routes/index.js`. Public Hub and documentation endpoints (`/health`, `/game-info`, `/openapi.json`, `/docs/`) sit before `currentUser`, while authenticated routes pass JWT extraction, `requireUser`, `express-validator` rules (`validate`), and `matchedData` in controllers before calling services and repositories. Unmatched routes hit `notFound` (`404`), and all errors normalize through `errorHandler` (including draining rejected multipart uploads).

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Map URLs and HTTP methods to guards, validators, and controllers | No SQL queries or gameplay logic |
| Validators | `src/validators` | Enforce input formats, pagination, sorting, and parameter rules | No database writes or HTTP responses |
| Controllers | `src/controllers` | Extract `matchedData`, invoke services, and format JSON status codes | No raw SQL or password hashing |
| Services | `src/services` | Implement auth rules, transaction lifecycles, server-side scoring, and ranking | No Express `req`/`res` objects |
| Repositories | `src/repositories` | Execute Sequelize and parameterized SQL queries | No HTTP status codes or role policy |
| Models | `src/models` | Configure the shared Sequelize pool and table scopes (`User`) | No request or business handling |

## 3. Data

The PostgreSQL database contains 20 application tables managed across 22 Sequelize migrations. Full table and column definitions are documented in [data-dictionary.md](data-dictionary.md).

![ERD](diagrams/erd.png)

PostgreSQL and migrations enforce NOT NULL fields, foreign-key relationships (`RESTRICT` / `CASCADE`), role check constraints (`ck_users_role`), and uniqueness rules (`uq_users_school_id`, `uq_users_email`, `uq_seat_game_user`, `uq_players_session_nickname`, `uq_game_sessions_join_code`). `src/errors/constraint-map.js` and `src/errors/db-errors.js` translate database violations into stable API responses (`SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`, `ALREADY_JOINED`, `NICKNAME_TAKEN`, `JOIN_CODE_TAKEN`, `INVALID_REFERENCE`).

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | `bcryptjs` hashes `password_hash` (cost 10); login uses `DUMMY_HASH` to avoid timing leaks |
| Login and tokens | `jsonwebtoken` issues `HS256` JWTs verified by `currentUser` (`Bearer <token>`) |
| Roles | `POST /auth/register` hardcodes `PLAYER`; question-set CRUD, `POST /question-sets/:id/questions`, and `POST /question-sets/:id/cover` require `HOST` or `ADMIN` |
| Input | `express-validator` rules, `matchedData`, whitelisted sort columns, and `multer` PNG/JPEG <= 1 MB limits |
| Game trust boundary | The server computes answer correctness, points, HP penalties, `game_results`, and podium ranks |
| Browsers (CORS) | Only origins listed in `CORS_ORIGINS` receive `Access-Control-Allow-Origin` headers |
| The Hub | `GET /results` requires a timing-safe match against `HUB_API_KEY` in `X-Hub-Key` |

## 5. Quality

The automated test suite comprises **44 Jest tests across 10 test files** (unit tests using `jest.mock` for services and error mapping, plus `supertest` HTTP integration suites against `<DB_NAME>_test`), achieving **96.4% line coverage** in `src/`. The Postman collection executes **72 requests and assertions** through Newman on a freshly reset database, playing a match to `/results`. `npm run check` (`scripts/ci-check.js`) verifies all criteria from scratch locally and in GitHub Actions.

## 6. Deployment

The [Render Blueprint](../render.yaml) provisions the `card-clash-api-mhast` Node service and `card-clash-api-mhast-db` PostgreSQL database in Singapore (`free` plan). On startup, `npm run start:render` applies pending migrations (`sequelize-cli db:migrate`), creates the initial administrator via `scripts/create-admin.js`, and starts `src/server.js`. The live base URL is `https://card-clash-api-mhast.onrender.com/api/v1` (note that free-plan instances sleep when idle and need up to 60 seconds on cold start).

## 7. Decisions and their reasons

| Decision | Reason | Alternative not taken |
|---|---|---|
| Use Sequelize migrations and parameterized SQL repositories | Keeps schema changes reproducible across dev, CI, and Render while preserving precise query control | Auto-syncing models or writing SQL directly in controllers |
| Persist finalized match summaries in `game_results` | Gives the Library Game Hub stable historical standings and completion state | Recomputing match results solely from raw answer logs on every poll |
| Use stateless `HS256` JWT bearer tokens and `X-Hub-Key` separation | Keeps player auth simple for SPAs while isolating Hub telemetry access | Server-side session cookies or sharing user JWTs with the Hub |
