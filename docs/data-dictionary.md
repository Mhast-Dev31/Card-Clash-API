# Card Clash Data Dictionary

Generated from the PostgreSQL schema created by Sequelize migrations.

## aid_requests

Revival requests from eliminated participants.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('aid_requests_id_seq'::regclass) |
| session_id | integer | NO | - |
| requester_id | integer | NO | - |
| target_id | integer | NO | - |
| status | character varying | NO | - |
| expires_at | timestamp with time zone | NO | - |

## answers

Answers submitted during a game with points and HP deltas.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('answers_id_seq'::regclass) |
| session_id | integer | NO | - |
| card_id | integer | NO | - |
| participant_id | integer | NO | - |
| player_id | integer | NO | - |
| selected_choice | integer | NO | - |
| correct | boolean | NO | - |
| points_earned | integer | NO | 0 |
| hp_change | integer | NO | 0 |
| answered_at | timestamp with time zone | NO | now() |

## cards

Cards contained in participant decks.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('cards_id_seq'::regclass) |
| deck_id | integer | NO | - |
| color | character varying | NO | - |
| card_type | character varying | NO | - |
| position | integer | NO | - |
| status | character varying | NO | - |
| question_card_id | integer | YES | - |
| power_card_id | integer | YES | - |

## choices

Answer choices belonging to questions.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('choices_id_seq'::regclass) |
| question_id | integer | NO | - |
| choice_index | integer | NO | - |
| choice_text | text | NO | - |
| is_correct | boolean | NO | false |

## comeback_cards

Cards used in comeback challenges.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('comeback_cards_id_seq'::regclass) |
| challenge_id | integer | NO | - |
| question_id | integer | NO | - |
| fixed_points | integer | NO | 100 |
| status | character varying | NO | - |

## comeback_challenges

Comeback challenges offered after revival eligibility.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('comeback_challenges_id_seq'::regclass) |
| revival_id | integer | NO | - |
| participant_id | integer | NO | - |
| time_limit_sec | integer | NO | 20 |
| points_lost | integer | NO | 0 |
| points_recovered | integer | NO | 0 |
| status | character varying | NO | - |
| started_at | timestamp with time zone | YES | - |
| ended_at | timestamp with time zone | YES | - |

## decks

Card decks assigned to participants.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('decks_id_seq'::regclass) |
| participant_id | integer | NO | - |
| status | character varying | NO | - |

## game_results

Final standings and completion status for completed games.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('game_results_id_seq'::regclass) |
| session_id | integer | NO | - |
| participant_id | integer | NO | - |
| final_score | integer | NO | - |
| final_hp | integer | NO | - |
| correct_answers | integer | NO | 0 |
| wrong_answers | integer | NO | 0 |
| power_cards_used | integer | NO | 0 |
| revivals_used | integer | NO | 0 |
| comeback_points | integer | NO | 0 |
| final_status | character varying | NO | - |

## game_sessions

Individual Card Clash matches.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('game_sessions_id_seq'::regclass) |
| join_code | character varying | NO | - |
| question_set_id | integer | NO | - |
| mode | character varying | NO | - |
| status | character varying | NO | - |
| started_at | timestamp with time zone | YES | - |
| ended_at | timestamp with time zone | YES | - |

## participant_members

Links players to solo or team participants.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('participant_members_id_seq'::regclass) |
| participant_id | integer | NO | - |
| player_id | integer | NO | - |

## participant_power_cards

Power cards acquired by participants.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('participant_power_cards_id_seq'::regclass) |
| participant_id | integer | NO | - |
| power_card_id | integer | NO | - |
| acquired_card_id | integer | NO | - |
| status | character varying | NO | - |
| stored_at | timestamp with time zone | NO | now() |

## participants

Solo or team competitors in a game.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('participants_id_seq'::regclass) |
| session_id | integer | NO | - |
| type | character varying | NO | - |
| name | character varying | NO | - |
| score | integer | NO | 0 |
| hp | integer | NO | 10 |
| revival_count | integer | NO | 0 |
| status | character varying | NO | - |

## players

Players who join game sessions with unique session nicknames.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('players_id_seq'::regclass) |
| session_id | integer | NO | - |
| nickname | character varying | NO | - |
| token | character varying | YES | - |
| status | character varying | NO | - |

## power_cards

Available power-card types and effects.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('power_cards_id_seq'::regclass) |
| name | character varying | NO | - |
| type | character varying | NO | - |
| description | text | NO | - |
| effect | text | NO | - |

## question_cards

Question-card point configurations by difficulty and mode.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('question_cards_id_seq'::regclass) |
| question_id | integer | NO | - |
| difficulty | character varying | NO | - |
| team_points | integer | NO | - |
| solo_points | integer | NO | - |

## question_sets

Collections of trivia questions with optional cover image URLs.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('question_sets_id_seq'::regclass) |
| title | character varying | NO | - |
| description | text | YES | - |
| subject | character varying | NO | - |
| grade_level | character varying | NO | - |
| cover_url | character varying | YES | - |

## questions

Trivia questions assigned to question sets.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('questions_id_seq'::regclass) |
| question_set_id | integer | NO | - |
| text | text | NO | - |
| type | character varying | NO | - |
| time_limit_sec | integer | NO | - |
| difficulty | character varying | NO | - |

## revivals

Revival attempts and outcomes.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('revivals_id_seq'::regclass) |
| aid_request_id | integer | NO | - |
| aiding_participant_id | integer | NO | - |
| outcome | character varying | NO | - |
| revival_cost | integer | NO | 100 |
| points_before_revival | integer | NO | - |
| points_retained | integer | NO | 0 |
| points_transferred | integer | NO | 0 |
| processed_at | timestamp with time zone | NO | now() |

## seat

Enforces one account seat per game session and stores nicknames and scores.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| id | integer | NO | nextval('seat_id_seq'::regclass) |
| game | integer | NO | - |
| user_id | integer | NO | - |
| nickname | character varying | NO | - |
| score | integer | NO | 0 |
| seat_number | integer | YES | - |
| joined_at | timestamp with time zone | NO | now() |

## users

Player, host, and administrator accounts.

| Column | Data type | Nullable | Default |
|---|---|---|---|
| user_id | integer | NO | nextval('users_user_id_seq'::regclass) |
| school_id | character varying | NO | - |
| full_name | character varying | NO | - |
| email | character varying | NO | - |
| role | character varying | NO | 'PLAYER'::character varying |
| created_at | timestamp with time zone | NO | now() |
| password_hash | character varying | YES | - |

