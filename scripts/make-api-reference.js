const fs = require('fs');
const path = require('path');
const yaml = require('yaml');
const pkg = require('../package.json');

const source = path.join(process.cwd(), 'src', 'docs', 'openapi.yaml');
const spec = yaml.parse(fs.readFileSync(source, 'utf8'));
const lines = [
  '# Card Clash API Reference',
  '',
  `Generated from \`src/docs/openapi.yaml\` for **${spec.info.title} ${pkg.version}**.`,
  '',
  'Local Base URL: `http://localhost:3001/api/v1`  ',
  'Production Base URL: `https://card-clash-api-mhast.onrender.com/api/v1`',
  '',
];

for (const [endpoint, operations] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(operations)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
    lines.push(`## ${method.toUpperCase()} ${endpoint}`);
    lines.push('', operation.summary || 'Operation', '');
    if (operation.description) {
      lines.push(operation.description.trim(), '');
    }
    if (Array.isArray(operation.security) && operation.security.length > 0) {
      const authNames = operation.security.flatMap((entry) => Object.keys(entry));
      lines.push(`Security: \`${authNames.join(', ')}\``, '');
    }
    lines.push(`Responses: ${Object.keys(operation.responses || {}).join(', ')}`, '');
  }
}

fs.mkdirSync(path.join(process.cwd(), 'docs'), { recursive: true });
fs.writeFileSync(path.join(process.cwd(), 'docs', 'api-reference.md'), `${lines.join('\n')}\n`);
