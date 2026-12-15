# User guide: Card Clash API

How each kind of user interacts with the API. Production Base URL: `https://card-clash-api-mhast.onrender.com/api/v1`. Local Base URL: `http://localhost:3001/api/v1`. Every endpoint is documented in OpenAPI (`GET /api/v1/openapi.json`) and can be tried interactively in Swagger UI at `/api/v1/docs/`.

## Players

1. Register an account with `POST /auth/register` (`school_id`, `full_name`, `email`, and an 8+ character `password`). Public registration always assigns the `PLAYER` role.
2. Log in with `POST /auth/login` and pass the returned JWT in `Authorization: Bearer <token>` on authenticated requests.
3. Browse question sets via `GET /question-sets` (supporting `?page=`, `?limit=`, `?sort=`, `?order=`, `?subject=`, and `?grade_level=`) and fetch questions via `GET /question-sets/:id/questions` (correct answers are withheld by the server).
4. Create a session (`POST /game-sessions`) or join a `LOBBY` session (`POST /game-sessions/:id/players` with a unique `nickname`). Each account is limited to one seat per session (`uq_seat_game_user`) and one unique nickname per session (`uq_players_session_nickname`).
5. Once started (`POST /game-sessions/:id/start`), submit answers with `POST /game-sessions/:id/answers` (`question_id`, `choice_id`) and review final standings after `POST /game-sessions/:id/finish`.

A player counts as having completed the game when the finish operation writes a `game_results` row with `final_status = 'COMPLETED'`.

## Hosts

1. Create and manage question sets using `POST /question-sets`, `GET /question-sets/:id`, `PATCH /question-sets/:id`, and `DELETE /question-sets/:id`, add questions with choices via `POST /question-sets/:id/questions`, and upload optional PNG/JPEG cover images (`<= 1 MB`) using `POST /question-sets/:id/cover` (all require `HOST` or `ADMIN`).
2. Create a match lobby with `POST /game-sessions` (`question_set_id` and `mode`: `SOLO` or `TEAM`) and share the generated 6-digit `join_code`.
3. Once players join, call `POST /game-sessions/:id/start` to allocate participants, decks, and cards and move the session to `ACTIVE`.
4. After gameplay concludes, call `POST /game-sessions/:id/finish` to aggregate scores and HP into `game_results` and close the session (`CLOSED`).

## Admins

Administrators hold the `ADMIN` role. On a new Render deployment without seed data, set `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` in the Render environment before starting; `scripts/create-admin.js` idempotently provisions the first `ADMIN` account during `npm run start:render`. In local development and test databases, demo admin `2099-0000` is seeded alongside demo players `2099-0001` through `2099-0005`.

## The Library Game Hub

The Library Game Hub calls `GET /results` with header `X-Hub-Key: <HUB_API_KEY>`. Adding `?since=<ISO timestamp>` returns only sessions whose `ended_at` falls strictly after that timestamp. Each returned session includes `session_code`, `started_at`, `ended_at`, ranked `players` (`school_id`, `nickname`, `score`, `completed`, `rank`), and the top-three `podium`.

## When something goes wrong

All errors use the shared JSON envelope `{ "error": { "code", "message" } }` (with an optional `details` array on validation errors). Common codes include `AUTH_REQUIRED` (`401`), `INVALID_TOKEN` (`401`), `INVALID_CREDENTIALS` (`401`), `FORBIDDEN` (`403`), `VALIDATION_FAILED` (`400`), `NOT_FOUND` (`404`), `QUESTION_SET_NOT_FOUND` (`404`), `SESSION_NOT_FOUND` (`404`), `SCHOOL_ID_TAKEN` (`409`), `EMAIL_TAKEN` (`409`), `ALREADY_JOINED` (`409`), `NICKNAME_TAKEN` (`409`), `SESSION_NOT_OPEN` (`409`), `SESSION_NOT_ACTIVE` (`409`), `ALREADY_ANSWERED` (`409`), `COVER_REQUIRED` (`400`), `INVALID_FILE_TYPE` (`400`), and `FILE_TOO_LARGE` (`413`).
