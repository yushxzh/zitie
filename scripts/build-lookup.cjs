const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const books = require('../curriculum/2016.json').books;

// 常用课内字排在前面，其他有笔顺的字按目录顺序补齐。
const available = fs.readdirSync(path.join(root, 'data'))
  .filter(file => /^\p{Script=Han}\.json$/u.test(file))
  .map(file => file.slice(0, -5)).sort();
const chars = new Set(Object.values(books).flat().map(row => (row.write || '') + (row.read || '')).join(''));
for (const char of available) chars.add(char);
fs.writeFileSync(path.join(root, 'characters.txt'), [...chars].join('') + '\n');
