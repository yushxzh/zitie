const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const volumes = [1, 2, 3, 4, 5, 6].flatMap(grade => [grade + 'A', grade + 'B']);
const checked = new Set();

function checkGlyph(char) {
  if (checked.has(char)) return;
  const path = join(__dirname, '..', 'data', char + '.json');
  const { strokes, medians } = JSON.parse(readFileSync(path, 'utf8'));
  assert(Array.isArray(strokes) && Array.isArray(medians) && strokes.length && strokes.length === medians.length,
    '笔顺数据不完整：' + char);
  checked.add(char);
}

function checkEdition(year, early, expected, firstTitle) {
  const { books, early: actualEarly } = require('../curriculum/' + year + '.json');
  assert.deepEqual(Object.keys(books).sort(), volumes, year + ' 版册次不完整');
  assert.deepEqual(actualEarly, early, year + ' 版早期资料标记有误');
  assert.equal(books['2A'].find(item => item.unit === 3)?.title, firstTitle, '二上第三单元版本不符');

  const counts = { lessons: 0, write: 0, read: 0 };
  for (const [volume, lessons] of Object.entries(books)) {
    assert(lessons.length, year + ' 版 ' + volume + ' 缺少课程');
    let lastUnit = 1;
    for (const lesson of lessons) {
      const label = [year, volume, lesson.title].join(' ');
      // 没有识字或写字任务的单元不收录，单元号允许跳号。
      assert(Number.isInteger(lesson.unit) && lesson.unit >= lastUnit && lesson.unit <= 8, label + ' 单元顺序有误');
      lastUnit = lesson.unit;
      assert(lesson.title?.trim() && (lesson.write || lesson.read), label + ' 缺少课名或生字');
      counts.lessons++;
      for (const type of ['write', 'read']) {
        const chars = lesson[type];
        const pinyin = lesson[type + 'Pinyin'];
        if (chars === undefined && pinyin === undefined) continue;
        assert(typeof chars === 'string' && /^\p{Script=Han}+$/u.test(chars), label + ' 字表格式有误');
        const syllables = pinyin?.trim().split(/\s+/);
        assert(syllables?.[0] && syllables.length === [...chars].length, label + ' 字音数量不一致');
        for (const char of chars) checkGlyph(char);
        counts[type] += syllables.length;
      }
    }
  }
  assert.deepEqual(counts, expected, year + ' 版课次或字数有变动');
  console.log(`${year} 版共 12 册，${counts.lessons} 课次，写字 ${counts.write} 项，识字 ${counts.read} 项`);
}

checkEdition(2016, [], { lessons: 356, write: 2500, read: 3000 }, '第4课 曹冲称象');
checkEdition(2024, ['4B', '5B', '6B'], { lessons: 352, write: 2500, read: 3161 }, '第4课 彩虹');
console.log(`已核验 ${checked.size} 个不同汉字的笔顺资料`);
