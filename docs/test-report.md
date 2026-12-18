# Test Report: Proving My API Works

**Course:** CS 313 Software Engineering 1 · Weeks 12 to 18 · Individual  
**API:** Card Clash API · **Developer:** Mhax Santy D. De Venecia (BSCS 3-2)

---

## 1 · Build information

| Field | Value | Field | Value |
|---|---|---|---|
| **Student** | Mhax Santy D. De Venecia | **Section** | BSCS 3-2 |
| **Group and game** | Group 2 — Card Clash | **GitHub username** | `Mhast-Dev31` |
| **Repository** | `https://github.com/Mhast-Dev31/Card-Clash-API` | | |
| **Release tested** | `v1.0.0` *(package.json / OpenAPI; CHANGELOG `1.1.0`)* | **Commit tested** | `fbf85b1` |
| **Live API** | `https://card-clash-api-mhast.onrender.com/api/v1` | | |
| **Dates tested** | `Dec 2–18, 2026` | **Node / PostgreSQL** | `v24.22.0` / `psql (PostgreSQL) 18.6` |

---

## 2 · Test plan

### 2.1 Scope

This test plan verifies the **Card Clash API** (`v1.0.0` in `package.json` / OpenAPI; `1.1.0` in `CHANGELOG.md`) across every implemented module: Library Game Hub Contract endpoints (`/health`, `/game-info`, `/results`), JWT account registration and authentication (`/auth/*`), question bank CRUD, pagination, sorting, keyword search, and PNG/JPEG cover uploads (`/question-sets/*`), transactional match lifecycle gameplay (`/game-sessions/*`, including `GET /game-sessions/:id`), and OpenAPI/Swagger UI documentation (`/openapi.json`, `/docs/`) locally and on the live Render deployment. Verification combines manual Postman checks, automated Newman collection runs on a freshly reset database, Jest unit tests (`jest.mock`), Supertest HTTP integration tests against a separate test database, statement/branch/line coverage analysis, external `curl`/browser security probes, and GitHub Actions CI checks. Out of scope for SE1 are high-concurrency load/stress testing, the SE2 browser frontend client, and unbuilt SE2 endpoints (`TEAM` mode pairing, Power Card inventory actions, and revival/comeback challenge endpoints).

### 2.2 Tools and environments

| # | Tool | Version | Environment | Used for |
|---|---|---|---|---|
| 1 | Postman (manual) | `12.41.3` | `http://localhost:3001/api/v1`, local PostgreSQL | Each endpoint and rule by hand |
| 2 | Postman Runner and `newman` | `6.2.3` (`npx newman`) | `localhost` after `npm run db:reset` | The whole collection in one run |
| 3 | Jest (unit, `jest.mock`) | `30.5.2` | No database (mocked repositories/models) | Rules in services and DB error mapper |
| 4 | `supertest` (HTTP) | `7.3.2` | Test database `<DB_NAME>_test` | Each module end to end |
| 5 | Jest coverage | `30.5.2` (`--coverage`) | Test database `<DB_NAME>_test` | What the tests ran |
| 6 | Swagger UI (`swagger-ui-express`) | `5.0.1` | `localhost` and live Render | Documentation matches the API |
| 7 | Browser and `curl` | `Chrome 159.0.0.0` / `curl 8.23.0` | `localhost` and live Render | CORS, Hub key, error safety |
| 8 | GitHub Actions; Render | GitHub Actions runner; Render Free | GitHub's machine; Render Singapore free plan | Clean-machine check (`npm run check`); live smoke test |

### 2.3 Test accounts

> Never write any real password, JWT secret, or `HUB_API_KEY` in this table.

| School ID | Role | Source | Purpose |
|---|---|---|---|
| `2099-0000` | `ADMIN` | Seeded (`demo-users.js`) | Question bank CRUD, cover uploads, admin-only error checks |
| `2099-0001` | `PLAYER` | Seeded (`demo-users.js`) | Seeded finished match & Supertest gameplay tests |
| `2099-0002` | `PLAYER` | Seeded (`demo-users.js`) | Seeded finished match & Supertest gameplay tests |
| `2099-0003` | `PLAYER` | Seeded (`demo-users.js`) | Non-member `403` and late-join `409` gameplay tests |
| `2099-0004` | `PLAYER` | Seeded (`demo-users.js`) | Incomplete participant (`LEFT`) in seeded Hub `/results` |
| `2099-0005` | `PLAYER` | Seeded (`demo-users.js`) | Unjoined account edge-case verification |
| `2099-1001` | `PLAYER` | Registered via Postman (`POST /auth/register`) | Manual/Newman Player 1 flow & role-escalation check |
| `2099-1002` | `PLAYER` | Registered via Postman (`POST /auth/register`) | Manual/Newman Player 2 flow & duplicate-nickname check |
| `2099-7001` | `PLAYER` | Registered during `tests/api/auth.api.test.js` (`<DB_NAME>_test`) | Automated Supertest registration, login, and `/auth/me` checks |
| `ADMIN_SCHOOL_ID` *(Render env)* | `ADMIN` | Created by `scripts/create-admin.js` on Render | Live Render smoke test admin operations |

---

## 3 · Manual tests with Postman (tool 1)

> Note: `TC-01`, `TC-02`, `TC-04`, and `TC-26` reflect previously recorded manual Postman runs (preserving `join_code: "249881"`), and all 33 cases below were also verified against a freshly reset local database on Dec 17, 2026 (`72/72` Newman assertions + local HTTP probes). Confirm `S3.1`–`S3.3` in Postman GUI on your screen before PDF export.

| ID | Request (verb and URL) | As whom | Input or condition | Expected | Actual | Pass? |
|---|---|---|---|---|---|---|
| TC-01 | `POST /api/v1/auth/register` | no token | New `school_id`, body sends `"role": "ADMIN"` | `201`, `user.role` is `"PLAYER"`, no `password` or `password_hash` in body | `201 Created`, `user.role: "PLAYER"`, no `password` / hash in body | `Pass` |
| TC-02 | `POST /api/v1/auth/login` | no token | Valid `school_id` (`2099-1001`), wrong password | `401`, `error.code: "INVALID_CREDENTIALS"` | `401 Unauthorized`, `code: "INVALID_CREDENTIALS"` (`"School ID or password is incorrect."`) | `Pass` |
| TC-03 | `POST /api/v1/auth/login` | no token | Unknown `school_id` (`2099-9998`) | `401 INVALID_CREDENTIALS`, identical body to TC-02 | `401 Unauthorized`, `{"error":{"code":"INVALID_CREDENTIALS","message":"School ID or password is incorrect."}}` (identical to TC-02) | `Pass` |
| TC-04 | `POST /api/v1/game-sessions/{id}/players` | `PLAYER` | Same account joins the same lobby twice *(Card Clash enforces 1 seat per user via `uq_seat_game_user` instead of idempotent `200` rejoin)* | `201` on first join (`seat_number: 1`), then `409 ALREADY_JOINED` | `201 Created` (`seat_number: 1`), then `409 ALREADY_JOINED` (`"You have already joined this game session."`) | `Pass` |
| TC-05 | `POST /api/v1/game-sessions/{id}/answers` | `PLAYER` | Same participant answers Q1 twice | `201` on first submit, then `409 ALREADY_ANSWERED` | `201 Created` on first submit, then `409 Conflict` (`ALREADY_ANSWERED`) | `Pass` |
| TC-06 | `GET /api/v1/health` | no token | Database running | `200`, `status: "ok"`, `database: "up"` | `200 OK`, `status: "ok"`, `database: "up"` | `Pass` |
| TC-07 | `GET /api/v1/game-info` | no token | None | `200`, `slug: "card-clash"`, `developer: "Mhast-Dev31"` | `200 OK`, `slug: "card-clash"`, `developer: "Mhast-Dev31"`, `version: "1.0.0"` | `Pass` |
| TC-08 | `GET /api/v1/route-does-not-exist` | no token | Non-existent endpoint | `404 NOT_FOUND`, shared error JSON without stack trace | `404 Not Found`, `{"error":{"code":"NOT_FOUND","message":"No route for GET /api/v1/route-does-not-exist"}}` | `Pass` |
| TC-09 | `POST /api/v1/auth/register` | no token | Duplicate `school_id` (`2099-1001`) | `409 SCHOOL_ID_TAKEN` | `409 Conflict`, `{"error":{"code":"SCHOOL_ID_TAKEN","message":"That school ID is already registered."}}` | `Pass` |
| TC-10 | `POST /api/v1/auth/register` | no token | Password shorter than 8 characters (`"short"`) | `400 VALIDATION_FAILED` | `400 Bad Request`, `code: "VALIDATION_FAILED"` | `Pass` |
| TC-11 | `POST /api/v1/auth/login` | no token | Valid Player 1 credentials | `200`, returns JWT `token` and `user` object | `200 OK`, 3-part HS256 JWT `token` and `user` (`role: "PLAYER"`) | `Pass` |
| TC-12 | `GET /api/v1/auth/me` | `PLAYER` | Valid `Authorization: Bearer <token>` | `200`, returns authenticated user without `password_hash` | `200 OK`, returns `user` (`school_id: "2099-1001"`, no `password_hash`) | `Pass` |
| TC-13 | `GET /api/v1/auth/me` | no token | Missing token, or `X-Demo-User: 2099-0001` header | `401 AUTH_REQUIRED` | `401 Unauthorized`, `code: "AUTH_REQUIRED"` for both | `Pass` |
| TC-14 | `POST /api/v1/question-sets` | `PLAYER` | Valid question set JSON with `PLAYER` token | `403 FORBIDDEN` | `403 Forbidden`, `{"error":{"code":"FORBIDDEN","message":"Only these roles may do this: HOST, ADMIN."}}` | `Pass` |
| TC-15 | `POST /api/v1/question-sets` | `ADMIN` | Valid `{ title, description, subject, grade_level }` | `201`, returns created `question_set` with numeric `id` | `201 Created`, returns `question_set` (`id: 2`) | `Pass` |
| TC-16 | `GET /api/v1/question-sets?page=1&limit=5&sort=title&order=asc` | no token | Valid pagination and sort params | `200`, returns `data[]` and `meta` (`page`, `limit`, `total`, `pages`) | `200 OK`, `data` array + `meta: {"page":1,"limit":5,"total":2,"pages":1}` | `Pass` |
| TC-17 | `GET /api/v1/question-sets?search=Computer` | no token | Keyword search query | `200`, returns matching question sets | `200 OK`, returns `data` (`1` matching set: `"Card Clash Demo Questions"`) | `Pass` |
| TC-18 | `GET /api/v1/question-sets?page=0` / `?sort=password_hash` | no token | Invalid page or non-whitelisted sort column | `400 VALIDATION_FAILED` | `400 Bad Request`, `code: "VALIDATION_FAILED"` for both | `Pass` |
| TC-19 | `GET /api/v1/question-sets/{id}` | no token | Existing set ID, then deleted/missing ID (`999999`) | `200` with `question_set`; `404 QUESTION_SET_NOT_FOUND` when missing | `200 OK` with `question_set`; `404 Not Found` (`QUESTION_SET_NOT_FOUND`) when missing | `Pass` |
| TC-20 | `PATCH /api/v1/question-sets/{id}` | `ADMIN` | Partial update `{ title, grade_level }` | `200`, returns updated `question_set` | `200 OK`, returns `question_set` with updated `title` and `grade_level` | `Pass` |
| TC-21 | `POST /api/v1/question-sets/{id}/questions` | `ADMIN` | Two choices marked `is_correct: true` | `400 INVALID_CHOICES` | `400 Bad Request`, `{"error":{"code":"INVALID_CHOICES","message":"Exactly one choice must be marked as correct."}}` | `Pass` |
| TC-22 | `POST /api/v1/question-sets/{id}/questions` | `ADMIN` | Valid question with 2 choices (exactly 1 `is_correct: true`) | `201`, returns `question` with `choices` | `201 Created`, returns `question` with `2` `choices` | `Pass` |
| TC-23 | `GET /api/v1/question-sets/1/questions` | no token | Seeded question set `1` | `200`, returns questions & choices without `is_correct` field | `200 OK`, returns `3` questions; `choices` omit `is_correct` | `Pass` |
| TC-24 | `POST /api/v1/question-sets/1/cover` | `ADMIN` | `multipart/form-data` PNG file (`cover.png`), then `.txt` file | `200` with `cover_url` (`/uploads/covers/...png`); `400 INVALID_FILE_TYPE` for `.txt` | `200 OK` (`cover_url: "/uploads/covers/set-1-....png"`); `400 Bad Request` (`INVALID_FILE_TYPE`) for `.txt` | `Pass` |
| TC-25 | `DELETE /api/v1/question-sets/{id}` | `ADMIN` | Unused temporary set ID, then in-use set `1` | `204 No Content` for unused set; `409 QUESTION_SET_IN_USE` for set `1` | `204 No Content` for unused set; `409 Conflict` (`QUESTION_SET_IN_USE`) for set `1` | `Pass` |
| TC-26 | `POST /api/v1/game-sessions` | `PLAYER` | `{"question_set_id": 1, "mode": "SOLO"}` | `201`, `status: "LOBBY"`, 6-digit `join_code` | `201 Created`, `id: 2`, `status: "LOBBY"`, `join_code: "104794"` | `Pass` |
| TC-27 | `POST /api/v1/game-sessions/{id}/players` | `PLAYER` (P2) | Player 2 reuses Player 1's nickname `"Card Ace"`, then unique `"Deck Master"` | `409 NICKNAME_TAKEN`, then `201` (`seat_number: 2`) | `409 Conflict` (`NICKNAME_TAKEN`) on `"Card Ace"`, then `201 Created` (`seat_number: 2`) on `"Deck Master"` | `Pass` |
| TC-28 | `POST /api/v1/game-sessions/{id}/start` | `PLAYER` (P1) | Lobby with 2 joined players | `200`, `session.status: "ACTIVE"`, 2 participants created with decks | `200 OK`, `session.status: "ACTIVE"`, `2` participants with dealt decks | `Pass` |
| TC-29 | `POST /api/v1/game-sessions/{id}/answers` | `PLAYER` (P1, P2) | P1 submits Q1 correct; P2 submits Q2 wrong; P2 submits Q3 correct | `201`: P1 `+150` pts; P2 `-2` HP (`hp: 8`); P2 `+450` pts | `201 Created`: P1 `score: 150`; P2 `hp_change: -2` (`hp: 8`); P2 `score: 450` | `Pass` |
| TC-30 | `POST /api/v1/game-sessions/{id}/finish` | `PLAYER` (P1) | Active session with answered questions | `200`, `session.status: "CLOSED"`, 2 `results` rows persisted | `200 OK`, `session.status: "CLOSED"`, `2` `results` rows persisted | `Pass` |
| TC-31 | `GET /api/v1/results` | Hub (`X-Hub-Key`) | Valid `X-Hub-Key`, then missing `X-Hub-Key` | `200` with ranked `players` and `podium` (`Deck Master` #1, `Card Ace` #2); `401 HUB_KEY_REQUIRED` without key | `200 OK` with `podium`: `#1 Deck Master (450)`, `#2 Card Ace (150)`; `401 HUB_KEY_REQUIRED` without key | `Pass` |
| TC-32 | `GET /api/v1/results?since=...` | Hub (`X-Hub-Key`) | `?since=2999-01-01T00:00:00Z` and `?since=not-a-date` | `200` with `results: []` for future date; `400 INVALID_SINCE` for invalid date | `200 OK` with `results: []`; `400 Bad Request` (`INVALID_SINCE`) for invalid date | `Pass` |
| TC-33 | `GET /api/v1/game-sessions/{id}` | `PLAYER` | Valid session ID after lobby creation | `200`, returns `session`, `players[]`, `participants[]` | `200 OK`, `session.status: "LOBBY"` with `players` & `participants` arrays | `Pass` |

**Evidence (screenshots of three cases: one `201`, one `4xx` with error body, and the duplicate join / rejoin pair):**

- `S3.1` *(TC-01 `POST /auth/register` -> `201 Created`, `role: "PLAYER"`)*: ![S3.1 Postman Register 201](screenshots/S3.1_postman_register_201.png)
- `S3.2` *(TC-02 `POST /auth/login` wrong password -> `401 INVALID_CREDENTIALS`)*: ![S3.2 Postman Login 401](screenshots/S3.2_postman_login_401.png)
- `S3.3` *(TC-04 duplicate join — first `201 Created` `seat_number: 1`, second `409 ALREADY_JOINED`)*:
  - First join (`201 Created`): ![S3.3a Postman First Join 201](screenshots/S3.3a_postman_join_201.png)
  - Duplicate join (`409 ALREADY_JOINED`): ![S3.3b Postman Duplicate Join 409](screenshots/S3.3b_postman_duplicate_join_409.png)

---

## 4 · The whole collection: Runner and `newman` (tool 2)

Commands run:
```powershell
npm.cmd run db:reset
# Run Postman Collection Runner on postman/card-clash-week-13.postman_collection.json
npx.cmd newman run postman/card-clash-week-13.postman_collection.json --env-var "baseUrl=http://localhost:3001/api/v1" --env-var "hubKey=$hubKey"
```

| Folder | Requests | Tests (assertions) | Failed |
|---|---|---|---|
| `Hub & Health` | 3 | `3` | `0` |
| `Accounts & Auth` | 15 | `15` | `0` |
| `Question Bank & Cover Upload` | 29 | `29` | `0` |
| `Game Sessions & Gameplay` | 20 | `20` | `0` |
| `Hub Results` | 5 | `5` | `0` |
| **Total** | **72** | **`72`** | **`0`** |

*(Runner duration: `6s 12ms`, avg `24 ms`; Newman duration: `8.1s`, avg `26ms` [min: `4ms`, max: `331ms`], `13.04kB` received.)*

- `S4.1` *(Postman Collection Runner — All `72`, Passed `72`, Failed `0`, Skipped `0`, Errors `0`)*: ![S4.1 Postman Collection Runner summary](screenshots/S4.1_postman_runner.jpg)
- `S4.2` *(72 requests, 72 assertions, 0 failed, `8.1s`, `26ms` average)*: ![S4.2 Newman summary table](screenshots/S4.2_newman_summary.png)

**One test script you wrote (paste the code of one `pm.test` and say what it proves):**

```javascript
pm.test("lists newly finished session with computed ranks", function () {
  pm.response.to.have.status(200);
  const body = pm.response.json();
  const code = pm.collectionVariables.get("joinCode");
  const match = body.results.find((g) => g.session_code === code);
  pm.expect(match).to.be.an("object");
  pm.expect(match.podium[0].nickname).to.eql("Deck Master");
  pm.expect(match.podium[0].score).to.eql(450);
  pm.expect(match.podium[1].nickname).to.eql("Card Ace");
  pm.expect(match.podium[1].score).to.eql(150);
});
```

This script proves that after a match finishes, `GET /api/v1/results` includes the newly closed session by its `joinCode` and ranks `Deck Master` (`450` points) in 1st place ahead of `Card Ace` (`150` points) on the podium.

---

## 5 · Unit tests with Jest (tool 3)

All **24 unit tests** across 5 files in `tests/unit/`:

*(Note on scoring rules: Card Clash calculates answer points by card difficulty tier and game mode via `pointsForQuestion(mode, questionRow)` rather than elapsed-millisecond decay; all 4 scoring edge cases—explicit `solo_points`, explicit `team_points`, `SOLO` fallback, and `TEAM` fallback—plus all ranking edge cases are listed below.)*

| File | Test name | Function | Mocked | Input → expected |
|---|---|---|---|---|
| `tests/unit/auth.service.test.js` | `register hashes password, forces PLAYER role, and strips password_hash` | `authService.register` | `userRepository`, `password`, `token` | Valid payload (even if `ADMIN` requested) → creates `PLAYER` with bcrypt hash, omits `password_hash` |
| `tests/unit/auth.service.test.js` | `register rejects taken school_id and taken email with 409` | `authService.register` | `userRepository` | Existing `school_id` → `409 SCHOOL_ID_TAKEN`; existing `email` → `409 EMAIL_TAKEN` |
| `tests/unit/auth.service.test.js` | `login returns identical 401 error for unknown school_id and wrong password` | `authService.login` | `userRepository`, `password` | Unknown ID vs wrong password → both throw `401 INVALID_CREDENTIALS` with identical message |
| `tests/unit/auth.service.test.js` | `login issues token when credentials match` | `authService.login` | `userRepository`, `password`, `token` | Matching credentials → `{ token: 'jwt.token.value', user }` without hash |
| `tests/unit/auth.service.test.js` | `getProfile requires authenticated account` | `authService.getProfile` | — | `null` → throws `'Log in first...'`; account object → returns public user |
| `tests/unit/db-errors.test.js` | `returns null for non-constraint errors` | `constraintOf`, `mapDatabaseError` | — | `new Error('other')` → `null` |
| `tests/unit/db-errors.test.js` | `maps known constraint names from constraint-map` | `mapDatabaseError` | — | `UniqueConstraintError('uq_seat_game_user')` → `{ status: 409, code: 'ALREADY_JOINED' }` |
| `tests/unit/db-errors.test.js` | `maps unknown unique constraints to 409 and foreign keys to 400` | `mapDatabaseError` | — | Unknown `UniqueConstraintError` → `409 CONFLICT`; `ForeignKeyConstraintError` → `400 INVALID_REFERENCE` |
| `tests/unit/game-sessions.service.test.js` | `pointsForQuestion uses card points and falls back to difficulty tiers` | `gameSessionsService.pointsForQuestion` | `models`, repositories | `('SOLO', { solo_points: 220, difficulty: 'EASY' })` → `220`; `('TEAM', { team_points: 180, difficulty: 'HARD' })` → `180`; `('SOLO', { difficulty: 'HARD' })` → `450`; `('TEAM', { difficulty: 'MEDIUM' })` → `200` |
| `tests/unit/game-sessions.service.test.js` | `createSession rejects missing question sets with 404` | `gameSessionsService.createSession` | `questionBankRepository` | `{ question_set_id: 99 }` (`null` set) → `404 QUESTION_SET_NOT_FOUND` |
| `tests/unit/game-sessions.service.test.js` | `addPlayer rejects already joined accounts and taken nicknames` | `gameSessionsService.addPlayer` | `sequelize.transaction`, `gameSessionsRepository` | Existing seat → `409 ALREADY_JOINED`; existing nickname → `409 NICKNAME_TAKEN` |
| `tests/unit/game-sessions.service.test.js` | `submitAnswer enforces session state, participant status, and duplicate checks` | `gameSessionsService.submitAnswer` | `sequelize.transaction`, `gameSessionsRepository` | `LOBBY` session → `409 SESSION_NOT_ACTIVE`; non-member → `403 FORBIDDEN`; `hp: 0` (`ELIMINATED`) → `409 PARTICIPANT_ELIMINATED` |
| `tests/unit/question-bank.service.test.js` | `listQuestionSets passes search filter and pagination offset to repository` | `questionBankService.listQuestionSets` | `questionBankRepository` | `{ page: 2, limit: 5, sort: 'title', order: 'desc', search: 'Library' }` → `offset: 5`, `meta: { page: 2, limit: 5, total: 1, pages: 1 }` |
| `tests/unit/question-bank.service.test.js` | `getQuestionSet returns set when found and throws 404 when missing` | `questionBankService.getQuestionSet` | `questionBankRepository` | ID `3` → set object; ID `999` → `404 QUESTION_SET_NOT_FOUND` |
| `tests/unit/question-bank.service.test.js` | `createQuestionSet defaults description to null when omitted` | `questionBankService.createQuestionSet` | `questionBankRepository` | `{ title, subject, grade_level }` → inserts with `description: null` |
| `tests/unit/question-bank.service.test.js` | `updateQuestionSet validates fields, checks existence, and strips unknown keys` | `questionBankService.updateQuestionSet` | `questionBankRepository` | `{ ignored: 'x' }` → `400 NO_FIELDS_TO_UPDATE`; missing ID → `404`; `{ title: 'Updated', ignored: 'drop-me' }` → updates `title` only |
| `tests/unit/question-bank.service.test.js` | `deleteQuestionSet enforces 404 and 409 in-use guards before deleting tree and cover` | `questionBankService.deleteQuestionSet` | `sequelize.transaction`, `questionBankRepository`, `fs.unlinkSync` | Missing → `404`; `count = 2` → `409 QUESTION_SET_IN_USE`; unused set with `cover_url` → deletes tree & unlinks cover file |
| `tests/unit/question-bank.service.test.js` | `listQuestions checks set existence and returns questions` | `questionBankService.listQuestions` | `questionBankRepository` | Missing set `99` → `404 QUESTION_SET_NOT_FOUND`; existing set `1` → question array |
| `tests/unit/question-bank.service.test.js` | `createQuestion validates single correct choice, checks set existence, and assigns tier points` | `questionBankService.createQuestion` | `sequelize.transaction`, `questionBankRepository` | 0 or 2 correct choices → `400 INVALID_CHOICES`; missing set → `404`; `'hard'` → `teamPoints: 300`, `soloPoints: 450` |
| `tests/unit/question-bank.service.test.js` | `attachCover cleans up uploaded file on 404 and removes old local cover on replacement` | `questionBankService.attachCover` | `questionBankRepository`, `fs.unlinkSync` | Missing set → unlinks temp upload & `404`; existing local cover → updates URL & unlinks old file |
| `tests/unit/results.service.test.js` | `ranks completed players descending and shares tied ranks` | `resultsService.rankPlayers` | — | Scores `600, 300, 300, 100` → ranks `1, 2, 2, 4` |
| `tests/unit/results.service.test.js` | `leaves uncompleted players unranked even with high scores` | `resultsService.rankPlayers` | — | `{ score: 900, completed: false }` vs `{ score: 150, completed: true }` → `null` and `1` |
| `tests/unit/results.service.test.js` | `groups finished games and limits podium to top three ranked players` | `resultsService.listFinishedGames` | `resultsRepository` | 4 rows (`3` completed, `1` incomplete) → `1` game, `podium` length `3` |
| `tests/unit/results.service.test.js` | `returns empty list when no finished games exist` | `resultsService.listFinishedGames` | `resultsRepository` | `[]` → `[]` |

**Explain one mock (`tests/unit/results.service.test.js`):**

```javascript
jest.mock('../../src/repositories/results.repository', () => ({
  findFinishedGamePlayers: jest.fn(),
}));
// ...
const feed = await resultsService.listFinishedGames();
expect(feed).toHaveLength(1);
expect(feed[0].podium).toHaveLength(3);
expect(feed[0].podium.map((p) => p.nickname)).toEqual(['Alpha', 'Beta', 'Gamma']);
```

Mocking `resultsRepository.findFinishedGamePlayers` lets the test supply deterministic player rows in memory with zero database queries or migrations, proving the grouping and ranking algorithm alone works. It would immediately catch bugs where an uncompleted player (`completed: false`) leaked onto the podium or where tied/sorted scores produced wrong podium ranks.

---

## 6 · HTTP tests with `supertest` (tool 4)

All **20 HTTP integration tests** across 5 files in `tests/api/`:

| File | Module | Success cases | Failure cases (status and code) |
|---|---|---|---|
| `tests/api/auth.api.test.js` | Accounts & Auth | `POST /auth/register` (`201`, forces `PLAYER`, hides hash), `POST /auth/login` (`200` JWT), `GET /auth/me` (`200` profile) | `409 SCHOOL_ID_TAKEN`, `409 EMAIL_TAKEN`, `400 VALIDATION_FAILED`, `401 INVALID_CREDENTIALS` (identical for bad password & unknown ID), `401 AUTH_REQUIRED`, `401 INVALID_TOKEN` (bad format, tampered, expired, `X-Demo-User`) |
| `tests/api/docs.api.test.js` | API Docs | `GET /openapi.json` (`200`, OpenAPI 3 matching `pkg.version`, >= 15 operations with summary & responses), `GET /docs/` (`200` Swagger HTML) | — |
| `tests/api/game-sessions.api.test.js` | Gameplay | Full match lifecycle: `POST /game-sessions` (`201`), `GET /game-sessions/:id` (`200`), `POST /players` (`201` Seats 1 & 2), `POST /start` (`200`), `POST /answers` (`201` `+150`, `-2 HP`, `+450`), `POST /finish` (`200`), `GET /results` (`200` podium) | `401 AUTH_REQUIRED` (all 6 routes), `404 QUESTION_SET_NOT_FOUND`, `400 NO_PLAYERS`, `409 SESSION_NOT_ACTIVE` (early/double finish), `409 ALREADY_JOINED`, `409 NICKNAME_TAKEN`, `409 SESSION_NOT_OPEN` (late join), `403 FORBIDDEN` (non-member answer), `409 ALREADY_ANSWERED` |
| `tests/api/hub.api.test.js` | Hub & Security | `GET /health` (`200`, no `x-powered-by`, `nosniff`), `GET /game-info` (`200`), `GET /results` (`200` seeded `418263` + `?since=` future empty), `OPTIONS /health` (CORS allowed origin) | `404 NOT_FOUND` (unknown route), `401 HUB_KEY_REQUIRED` (missing/wrong `X-Hub-Key`), `400 INVALID_SINCE`, CORS blocked origin (no `access-control-allow-origin`) |
| `tests/api/question-bank.api.test.js` | Question Bank | `GET /question-sets` (`200` paging, sort, `subject`, `search`), `GET /question-sets/:id` (`200`), `POST /question-sets` (`201`), `PATCH /question-sets/:id` (`200`), `POST /questions` (`201`), `GET /questions` (`200` hides `is_correct`), `DELETE /question-sets/:id` (`204`), `POST /cover` (`200` + `GET /uploads/covers/...`) | `400 VALIDATION_FAILED` (bad `page`/`sort`/non-int `:id`/empty `title`), `404 QUESTION_SET_NOT_FOUND`, `401 AUTH_REQUIRED`, `403 FORBIDDEN` (`PLAYER`), `400 NO_FIELDS_TO_UPDATE`, `400 INVALID_CHOICES`, `409 QUESTION_SET_IN_USE`, `400 COVER_REQUIRED`, `400 INVALID_FILE_TYPE` |

- `S6.1` *(10/10 suites passed, 44/44 tests passed in `13.608 s`)*: ![S6.1 npm test output](screenshots/S6.1_npm_test.png)

**Why a separate test database?**

Using `<DB_NAME>_test` (`NODE_ENV=test`) lets `global-setup.js` wipe, re-migrate, and re-seed the database cleanly before every test run without ever deleting or corrupting development data in `<DB_NAME>`. It also guarantees deterministic seed IDs and constraints so tests behave identically locally and in CI regardless of prior manual API calls.

---

## 7 · Coverage (tool 5)

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| `95.38%` (`723/758`) | `70.08%` (`246/351`) | `99.27%` (`136/137`) | `96.4%` (`697/723`) |

- `S7.1`: ![S7.1 Coverage Summary](screenshots/S7.1_coverage_summary.png)

**What is not covered, and does it matter?**

The two files in `src/` with the lowest line coverage are:
1. **`src/services/health.service.js`** (`83.33%` statements, `83.33%` lines): **Line 10** (`return 'down'` inside the `catch` block of `checkDatabase()`) never ran because PostgreSQL is always running during `supertest` and no unit test mocks `healthRepository.ping()` to reject. **Does it deserve a test?** Yes, a small unit test mocking `healthRepository.ping` to reject (plus testing `GET /health` returning `503` when `database === 'down'`) is worthwhile because degraded-health reporting is part of the Hub Contract.
2. **`src/errors/db-errors.js`** (`85%` statements, `75%` branches, `84.21%` lines): **Lines 21, 24, and 32** never ran—lines `21` and `24` are fallback substring checks (`constraint.includes('school_id')` / `email`) superseded by `constraintMap` entries (`uq_users_school_id`, `uq_users_email`), and line `32` is an unreachable fallback `return` because `constraintOf()` only returns non-null for `UniqueConstraintError` or `ForeignKeyConstraintError` (both handled on lines `26–31`). **Does it deserve a test?** Low priority: `constraintMap` already handles the real Postgres constraint names, though keeping lines `20–25` tested or removing dead fallback branches keeps error mapping clean.

---

## 8 · Documentation against reality: Swagger UI (tool 6)

Opened `http://localhost:3001/api/v1/docs/` (and live `/api/v1/docs/`), logged in via `POST /auth/login`, clicked **Authorize**, pasted the Bearer JWT, and tested three operations:

| Operation | Documented responses | Actual response | Matches? | Fix made (if any) |
|---|---|---|---|---|
| `GET /question-sets` *(public)* | `200`, `400` | `200 OK` with `data[]` (`id: 1`) and `meta` (`page: 1, limit: 10, total: 1, pages: 1`) | `Yes` | `None` |
| `POST /game-sessions` *(protected, succeeds)* | `201`, `400`, `401`, `404` | `201 Created` (`session.id: 3`, `join_code: "220784"`, `status: "LOBBY"`) | `Yes` | `None` |
| `POST /question-sets` *(protected as `PLAYER`, must fail)* | `201`, `400`, `401`, `403` | `403 FORBIDDEN` (`"Only these roles may do this: HOST, ADMIN."`) | `Yes` | `None` |

- `S8.1`: ![S8.1 Swagger UI Authorize](screenshots/S8.1_swagger_authorize.png)
- `S8.2`: ![S8.2 Swagger UI Try It Out GET /question-sets](screenshots/S8.2_swagger_try_it_out.png)

---

## 9 · Security from outside: browser and `curl` (tool 7)

*(Note: in Windows PowerShell, invoke `curl.exe` instead of the `curl` alias.)*

| ID | Check | Command or action | Expected | Actual |
|---|---|---|---|---|
| SEC-01 | `/results` without the key | Open `http://localhost:3001/api/v1/results` in the browser (also checked on live Render) | `401 HUB_KEY_REQUIRED` | `401 Unauthorized`, `{"error":{"code":"HUB_KEY_REQUIRED","message":"Send the library key in the X-Hub-Key header."}}` |
| SEC-02 | `/results` with the key | `curl.exe -H "X-Hub-Key: <HUB_API_KEY>" http://localhost:3001/api/v1/results` | `200`, contract format (`game`, `developer`, `results`) | `200 OK`, `{"game":"card-clash","developer":"Mhast-Dev31","generated_at":"...","results":[...]}` |
| SEC-03 | CORS, allowed origin | `curl.exe -i -H "Origin: http://localhost:5173" http://localhost:3001/api/v1/health` | `access-control-allow-origin: http://localhost:5173` present | `200 OK`, `Access-Control-Allow-Origin: http://localhost:5173`, `Vary: Origin` |
| SEC-04 | CORS, unlisted origin | `curl.exe -i -H "Origin: http://evil.test" http://localhost:3001/api/v1/health` | No `access-control-allow-origin` header | `200 OK`, no `Access-Control-Allow-Origin` header |
| SEC-05 | Broken JSON body | `curl.exe -X POST -H "Content-Type: application/json" -d "{\"school_id\":" http://localhost:3001/api/v1/auth/login` | `400` as JSON (`{ error: { code, message } }`), no stack trace | `400 Bad Request`, `{"error":{"code":"BAD_REQUEST","message":"Unexpected end of JSON input"}}` (no stack trace) |
| SEC-06 | Changed token | `curl.exe -H "Authorization: Bearer <tampered-token>" http://localhost:3001/api/v1/auth/me` | `401 INVALID_TOKEN` | `401 Unauthorized`, `{"error":{"code":"INVALID_TOKEN","message":"This token is not valid. Log in again."}}` |

- `S9.1` *(allowed origin `http://localhost:5173` — `Access-Control-Allow-Origin: http://localhost:5173`, `Vary: Origin`)*: ![S9.1 curl SEC-03 allowed origin](screenshots/S9.1_curl_cors_allowed.png)
- `S9.2` *(unlisted origin `http://evil.test` — no `Access-Control-Allow-Origin` header)*: ![S9.2 curl SEC-04 unlisted origin](screenshots/S9.2_curl_cors_blocked.png)

---

## 10 · Clean machine and live API: GitHub Actions and Render (tool 8)

### 10.1 GitHub Actions

- **Latest run on `main`:** Run `#49471693757` (`https://github.com/Mhast-Dev31/Card-Clash-API/actions/runs/49471693757`, commit `fbf85b1`) — `2026-12-15T05:31:36Z` to `05:32:24Z` UTC (`13:31:36–13:32:24 PHT`, `48s`, `success`).
- **Scorecard summary:** `Everything passed (27 checks).` on GitHub Actions (Criteria `A` Set-up through `G` Git history downloaded from the class template workflow); local `npm.cmd run check` passed **`55 passed, 0 failed`** across all Week 16 Criteria `A`–`O` on `Dec 17, 2026`.

- `S10.1` *(GitHub Actions Run `#49471693757`, commit `fbf85b1`, `Success` in `48s` — full `CS 313 automatic check` scorecard: `Everything passed (27 checks).` across Criteria `A`–`G`)*: ![S10.1 GitHub Actions Run Summary](screenshots/S10.1_github_actions_summary.png)

### 10.2 Live smoke test

On the live API (`https://card-clash-api-mhast.onrender.com/api/v1`) using a Postman `Render` environment:

| # | Step on the live API | Expected | Actual |
|---|---|---|---|
| 1 | `GET /health` *(note how long the first request took after sleeping)* | `200`, `database: "up"` | `200 OK`, `database: "up"` (`0.61s` warm; woke cleanly during `npm run check`) |
| 2 | `GET /game-info` | `name: "Card-Clash"`, `developer: "Mhast-Dev31"`, `version: "1.0.0"` | `200 OK`, `slug: "card-clash"`, `name: "Card-Clash"`, `developer: "Mhast-Dev31"`, `version: "1.0.0"` |
| 3 | Admin logs in (`POST /auth/login` with Render `ADMIN_SCHOOL_ID`) *(Note: Card Clash provisions `ADMIN` directly via `scripts/create-admin.js` rather than a separate host-promotion route)* | `200` with `ADMIN` JWT | `200 OK` with `ADMIN` JWT |
| 4 | Admin creates a question set & question (`POST /question-sets`, `POST /questions`) and session (`POST /game-sessions`); two players join (`POST /players`) | `201`s | `201 Created` (`question_set`, question, session `475486`, `Card Ace` & `Deck Master` joined) |
| 5 | Start match, submit answers, and close game (`POST /start`, `POST /answers`, `POST /finish`) | Points/HP calculated; `200 CLOSED` | `200 ACTIVE`, `201` (`Card Ace` `+300` pts), `200 CLOSED` (`2026-12-17T16:51:01.919Z`) |
| 6 | `GET /results` with the live `X-Hub-Key` | `200`, finished game with ranked `players` and `podium` | `200 OK` (`224 ms`), `session_code: "475486"`, `Card Ace` (`300`, `rank: 1`, `completed: true`) & `Deck Master` |

- `S10.2` *(live Render `GET /results` returning `200 OK` for finished session `475486`)*: ![S10.2 Live Render Results](screenshots/S10.2_live_render_results.png)

---

## 11 · Defects found, and the conclusion

### 11.1 Defect log

*(Defects uncovered during development, CI verification, and integration testing across Git history and `docs/development-journey.md`:)*

| # | Found by (tool, test ID) | What went wrong | Cause | Fix | Commit |
|---|---|---|---|---|---|
| D-01 | `supertest` / `curl` (gameplay & cover upload) | Answer submission looked up wrong identifier, and early `401`/`403` errors on multipart cover uploads caused `ECONNRESET` socket drops | Answer query needed `card.card_id`, and `errorHandler` responded before draining incoming `multipart/form-data` streams | Updated `submitAnswer` to pass `card.card_id` and drained unread multipart streams in `src/middlewares/error-handler.js` before sending JSON error | `021b300` |
| D-02 | Postman / `supertest` (`TC-09`) | Duplicate `school_id` or `email` registrations threw unhandled `500` responses instead of `409` | PostgreSQL unique constraint violations (`uq_users_school_id`, `uq_users_email`) were not mapped in error handling | Added `src/errors/db-errors.js` and `src/errors/constraint-map.js` plus migration `20261120001000-add-week13-constraints-and-cover.js` | `0abbae1` |
| D-03 | GitHub Actions (`npm run check`) & Render deploy | `global-setup.js` needed cross-platform CLI execution on Linux; Render failed startup when `DATABASE_URL` replaced `DB_HOST..DB_PASSWORD`; `new Sequelize` misparsed `DATABASE_URL` | Strict `.env` checks assumed local host/port fields and `Sequelize` constructor expected separate args instead of `dbConfig.url` | Used cross-platform `npx sequelize-cli` in `tests/setup/global-setup.js`, made `DB_*` optional when `DATABASE_URL` is present, and passed `dbConfig.url` in `src/models/index.js` | `cf05fb1` / `231f1f0` / `572afc3` |
| D-04 | Portfolio review (`docs/technical-spec.md`) | Link to `render.yaml` in `docs/technical-spec.md` broke when viewed on GitHub | Link pointed to `render.yaml` instead of `../render.yaml` relative to `docs/` | Changed link target to `../render.yaml` in `docs/technical-spec.md` | `608c36e` |
| D-05 | Release version audit (`package.json` vs `CHANGELOG.md`) | `package.json`, `GET /game-info`, and `GET /openapi.json` report `1.0.0` while `CHANGELOG.md` lists `1.1.0` for the Question Bank CRUD release | `CHANGELOG.md` was bumped to `1.1.0` in `fc5b525` without bumping `package.json` `"version"` | Open (`1.0.0` kept until next release tag; bump `package.json` to `1.1.0` before SE2 handoff) | Open |

### 11.2 Results summary

| Tool | Cases | Passed | Failed | Known issue |
|---|---|---|---|---|
| Postman manual | 33 | `33` | `0` | `None` (`S3.1`–`S3.3` captured in Postman Desktop) |
| Collection / `newman` | 72 | `72` | `0` | `None` |
| Jest unit + `supertest` | 44 (`24` unit + `20` HTTP) | `44` | `0` | `health.service.js` catch (`503`) & `errorHandler` `500` branch untested |
| Swagger, browser/`curl`, live | 15 (`3` Swagger + `6` security + `6` live) | `15` | `0` | Render free-tier cold start (~30–60s) & ephemeral `/uploads/` storage |

### 11.3 Conclusion

Card Clash API is ready for SE2 client integration for core authentication, question bank CRUD and cover uploads, solo trivia match lifecycles, and Hub results reporting (`44` Jest unit/integration tests at `96.4%` line coverage, a `72`-request Newman collection & Runner pass, `55/55` local `npm run check` criteria, and live Render end-to-end smoke verification passing). Unbuilt SE2 backlog features—specifically `TEAM` mode pairing (`startSession` currently creates `SOLO` participants), Power Card inventory effects, and revival/comeback challenge endpoints—remain deferred at the schema level, while `health.service.js`'s database-down (`503`) branch is unverified by automated tests and `package.json` still reads `1.0.0` against `CHANGELOG.md`'s `1.1.0`. On the Render free plan, the two biggest operational risks are cold-start latency up to 60 seconds after inactivity and ephemeral container storage wiping local `/uploads/covers/` files on restart/redeploy. The first test I would add next is a unit + HTTP test mocking `healthRepository.ping()` rejection to verify `GET /api/v1/health` returns `503` with `database: "down"`, followed by tests for the SE2 Power Card and revival transactions as those routes are built.

I confirm that every result and screenshot in this report comes from my own build and my own screen. Name and date:

`Mhax Santy D. De Venecia — Dec 18, 2026`
