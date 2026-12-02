const fs = require('fs');
const path = require('path');
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../src/models');

const descriptions = {
  users: 'Player, host, and administrator accounts.',
  question_sets: 'Collections of trivia questions with optional cover image URLs.',
  power_cards: 'Available power-card types and effects.',
  questions: 'Trivia questions assigned to question sets.',
  choices: 'Answer choices belonging to questions.',
  game_sessions: 'Individual Card Clash matches.',
  seat: 'Enforces one account seat per game session and stores nicknames and scores.',
  players: 'Players who join game sessions with unique session nicknames.',
  participants: 'Solo or team competitors in a game.',
  participant_members: 'Links players to solo or team participants.',
  decks: 'Card decks assigned to participants.',
  cards: 'Cards contained in participant decks.',
  participant_power_cards: 'Power cards acquired by participants.',
  answers: 'Answers submitted during a game with points and HP deltas.',
  aid_requests: 'Revival requests from eliminated participants.',
  revivals: 'Revival attempts and outcomes.',
  comeback_challenges: 'Comeback challenges offered after revival eligibility.',
  comeback_cards: 'Cards used in comeback challenges.',
  question_cards: 'Question-card point configurations by difficulty and mode.',
  game_results: 'Final standings and completion status for completed games.',
};

async function main() {
  const tables = await sequelize.query(
    `SELECT tablename AS name
       FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename NOT IN ('SequelizeMeta', 'SequelizeData')
      ORDER BY tablename`,
    { type: QueryTypes.SELECT }
  );

  const lines = [
    '# Card Clash Data Dictionary',
    '',
    'Generated from the PostgreSQL schema created by Sequelize migrations.',
    '',
  ];

  for (const table of tables) {
    const name = table.name;
    const columns = await sequelize.query(
      `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = :name
        ORDER BY ordinal_position`,
      { replacements: { name }, type: QueryTypes.SELECT }
    );

    lines.push(`## ${name}`, '', descriptions[name] || `Data stored for ${name}.`, '');
    lines.push('| Column | Data type | Nullable | Default |', '|---|---|---|---|');
    for (const column of columns) {
      lines.push(
        `| ${column.column_name} | ${column.data_type} | ${column.is_nullable} | ${column.column_default || '-'} |`
      );
    }
    lines.push('');
  }

  fs.mkdirSync(path.join(process.cwd(), 'docs'), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), 'docs', 'data-dictionary.md'), `${lines.join('\n')}\n`);
  await sequelize.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
