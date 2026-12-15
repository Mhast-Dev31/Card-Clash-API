# Card Clash API Reference

Generated from `src/docs/openapi.yaml` for **Card Clash API 1.0.0**.

Local Base URL: `http://localhost:3001/api/v1`  
Production Base URL: `https://card-clash-api-mhast.onrender.com/api/v1`

## GET /health

Check API and database health

Responses: 200, 503

## GET /game-info

Read Card Clash game metadata

Responses: 200

## GET /results

Read finished game results for the Hub

Finished games ordered oldest first, each with ranked players and top-three podium.

Security: `hubKey`

Responses: 200, 400, 401

## POST /auth/register

Register a player account

Creates a PLAYER account. Any role sent in the request body is ignored.

Responses: 201, 400, 409

## POST /auth/login

Log in and receive a JWT

Returns an identical 401 INVALID_CREDENTIALS response for unknown school IDs and wrong passwords.

Responses: 200, 400, 401

## GET /auth/me

Read the authenticated account

Security: `bearerAuth`

Responses: 200, 401

## GET /question-sets

List question sets with pagination, sorting, and filters

Responses: 200, 400

## POST /question-sets

Create a new question set

Security: `bearerAuth`

Responses: 201, 400, 401, 403

## GET /question-sets/{id}

Read a single question set

Responses: 200, 400, 404

## PATCH /question-sets/{id}

Update an existing question set

Security: `bearerAuth`

Responses: 200, 400, 401, 403, 404

## DELETE /question-sets/{id}

Delete an unused question set and its questions

Security: `bearerAuth`

Responses: 204, 400, 401, 403, 404, 409

## GET /question-sets/{id}/questions

List questions and answer choices in a question set

Responses: 200, 400, 404

## POST /question-sets/{id}/questions

Add a question with answer choices to a question set

Security: `bearerAuth`

Responses: 201, 400, 401, 403, 404

## POST /question-sets/{id}/cover

Upload a PNG or JPEG cover image for a question set

Security: `bearerAuth`

Responses: 200, 400, 401, 403, 404, 413

## POST /game-sessions

Create a new game session lobby

Security: `bearerAuth`

Responses: 201, 400, 401, 404

## GET /game-sessions/{id}

Read session status, joined players, and participants

Security: `bearerAuth`

Responses: 200, 400, 401, 404

## POST /game-sessions/{id}/players

Join a game session lobby as a player

Security: `bearerAuth`

Responses: 201, 400, 401, 404, 409

## POST /game-sessions/{id}/start

Start a lobby session and deal participant decks

Security: `bearerAuth`

Responses: 200, 400, 401, 404, 409

## POST /game-sessions/{id}/answers

Submit a question answer and update server-side score and HP

Security: `bearerAuth`

Responses: 201, 400, 401, 403, 404, 409

## POST /game-sessions/{id}/finish

Finish an active game session and record final results

Security: `bearerAuth`

Responses: 200, 400, 401, 404, 409

## GET /openapi.json

Read the OpenAPI 3 specification JSON

Responses: 200

## GET /docs/

Open interactive Swagger UI documentation

Responses: 200

