'use strict';

const $ = selector => document.querySelector(selector);
const form = $('#character-form');
const input = $('#character-input');
const message = $('#status');
const content = $('#content');
const tabs = $('#characters');
const printButton = $('#print-button');
const stage = $('#stage');
const playback = $('#playback');
const pinyinDialog = $('#pinyin-dialog');
const pinyinInput = $('#pinyin-input');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lessons = [];
let current;
let writer;
let animation = 0;
let loadSequence = 0;
let gridType = 'tian';

function svgElement(name, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

// 逐笔图和描红格共用同一份路径，避免为复杂字重复嵌入整段笔画数据。
function makeGlyphs(strokes, index) {
  const symbols = svgElement('svg', { class: 'icons', 'aria-hidden': true });
  const defs = svgElement('defs');
  const scale = HanziWriter.getScalingTransform(100, 100, 6).transform;
  strokes.forEach((d, i) => defs.append(svgElement('path', { id: 'stroke-' + index + '-' + i, d })));
  symbols.append(defs);
  function draw(count = strokes.length) {
    const svg = svgElement('svg', { viewBox: '0 0 100 100', 'aria-hidden': true });
    const group = svgElement('g', { transform: scale });
    for (let i = 0; i < count; i++) {
      group.append(svgElement('use', { href: '#stroke-' + index + '-' + i }));
    }
    svg.append(group);
    return svg;
  }
  return { symbols, draw };
}

function makeSheet(lesson, index, total, courseLabel) {
  const { char, data, reading } = lesson;
  const sheet = $('#character-template').content.firstElementChild.cloneNode(true);
  const count = data.strokes.length;
  const { symbols, draw } = makeGlyphs(data.strokes, index);
  sheet.prepend(symbols);
  sheet.querySelector('h2').textContent = char;
  sheet.querySelector('.stroke-count').textContent = '共 ' + count + ' 画';
  sheet.querySelector('.course-print').textContent = courseLabel || '';
  sheet.querySelector('.page-number').textContent = (index + 1) + ' / ' + total;
  const edit = sheet.querySelector('.edit-pinyin');
  edit.querySelector('span').textContent = reading;
  edit.setAttribute('aria-label', '修改“' + char + '”的拼音');
  edit.addEventListener('click', editReading);

  const steps = sheet.querySelector('.stroke-steps');
  for (let i = 0; i < count; i++) {
    const step = document.createElement('button');
    step.type = 'button';
    step.className = 'step';
    step.setAttribute('aria-label', '演示第 ' + (i + 1) + ' 笔');
    const square = document.createElement('span');
    square.className = 'grid';
    square.append(draw(i + 1));
    step.append(square, String(i + 1));
    step.addEventListener('click', () => showStroke(i, step));
    steps.append(step);
  }

  const practice = sheet.querySelector('.practice-grid');
  // A4 每行放十笔，笔画少的字把剩余纸面留给临写。
  const rows = Math.max(6, 9 - Math.ceil(count / 10));
  for (let i = 0; i < rows * 8; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid';
    if (i < 2) cell.append(draw());
    else if (i < 5 || (i >= 8 && i < 32 && i % 8 < 3)) {
      cell.classList.add('trace');
      cell.append(draw());
    }
    practice.append(cell);
  }
  return sheet;
}

function setGrid(type) {
  gridType = type;
  content.classList.toggle('rice-grid', type === 'mi');
  content.querySelectorAll('[data-grid]').forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.grid === type);
  });
}

content.addEventListener('click', event => {
  const button = event.target.closest('[data-grid]');
  if (button) setGrid(button.dataset.grid);
});

function editReading() {
  $('#pinyin-title').textContent = '修改“' + current.char + '”的拼音';
  pinyinInput.value = current.reading;
  const readings = pinyinPro.polyphonic(current.char, { type: 'array' })[0].filter(Boolean);
  $('#suggestions').replaceChildren(...readings.map(reading => {
    const option = document.createElement('button');
    option.type = 'button';
    option.textContent = reading;
    option.addEventListener('click', () => { pinyinInput.value = reading; });
    return option;
  }));
  pinyinDialog.showModal();
  pinyinInput.select();
}

$('#pinyin-form').addEventListener('submit', event => {
  event.preventDefault();
  current.reading = pinyinInput.value.trim();
  current.sheet.querySelector('.edit-pinyin span').textContent = current.reading;
  pinyinDialog.close();
});
$('#close-pinyin').addEventListener('click', () => pinyinDialog.close());
$('#help-button').addEventListener('click', () => $('#help-dialog').showModal());

function setPlayback(action, label) {
  playback.dataset.action = action;
  playback.querySelector('use').setAttribute('href', '#' + action);
  playback.querySelector('span').textContent = label;
}

async function replay() {
  const id = ++animation;
  setPlayback('pause', '暂停演示');
  await writer.animateCharacter();
  if (id === animation) setPlayback('replay', '重播笔顺');
}

playback.addEventListener('click', () => {
  if (playback.dataset.action === 'pause') {
    writer.pauseAnimation();
    setPlayback('play', '继续演示');
  } else if (playback.dataset.action === 'play') {
    writer.resumeAnimation();
    setPlayback('pause', '暂停演示');
  } else {
    replay();
  }
});

async function showStroke(index, button) {
  const id = ++animation;
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'nearest' });
  setPlayback('replay', '重播笔顺');
  await writer.showCharacter({ duration: 0 });
  if (id !== animation) return;
  button.classList.add('demonstrating');
  await writer.highlightStroke(index);
  button.classList.remove('demonstrating');
}

async function selectLesson(lesson) {
  current = lesson;
  for (const item of lessons) {
    item.sheet.classList.toggle('active', item === lesson);
    item.tab.setAttribute('aria-pressed', item === lesson);
  }
  stage.setAttribute('aria-label', '“' + lesson.char + '”的笔顺演示');
  // Hanzi Writer 会在 document 上注册触摸监听，所有字共用一个实例。
  if (!writer) {
    writer = new HanziWriter(stage, {
      width: 240, height: 240, padding: 15,
      strokeColor: '#193a36', outlineColor: '#dfe7e3', highlightColor: '#d34730',
      strokeAnimationSpeed: 1.25, strokeHighlightSpeed: 1, delayBetweenStrokes: 320, strokeFadeDuration: 120,
      showCharacter: reducedMotion.matches, charDataLoader: () => current.data
    });
    stage.querySelector('svg').setAttribute('viewBox', '0 0 240 240');
  }
  const id = ++animation;
  await writer.setCharacter(lesson.char);
  if (id !== animation) return;
  if (reducedMotion.matches) {
    setPlayback('replay', '播放笔顺');
    writer.showCharacter({ duration: 0 });
  } else {
    replay();
  }
}

function parseCharacters(value) {
  const chars = Array.from(value.trim());
  if (!chars.length || chars.length > 4 || chars.some(char => !/^\p{Script=Han}$/u.test(char))) {
    throw new Error('请输入 1～4 个汉字，去掉空格、数字和标点。');
  }
  return chars;
}

async function fetchCharacter(char) {
  const response = await fetch('data/' + encodeURIComponent(char) + '.json');
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('字形加载失败');
  const data = await response.json();
  if (!data.strokes?.length || data.medians?.length !== data.strokes.length) {
    throw new Error('笔顺数据不完整');
  }
  return data;
}

function updateCount() {
  const count = Array.from(input.value.trim()).length;
  $('#input-count').textContent = count;
  form.classList.toggle('over-limit', count > 4);
}

async function loadCharacters(value, course) {
  const sequence = ++loadSequence;
  form.hidden = Boolean(course);
  $('#course-path').hidden = $('#course-controls').hidden = $('#course-kind').hidden = !course;
  $('#page-title').textContent = course?.title || '汉字笔顺字帖';
  printButton.disabled = true;
  content.hidden = true;
  tabs.hidden = true;
  message.textContent = '正在准备字帖…';
  try {
    const chars = course ? Array.from(value) : parseCharacters(value);
    if (!window.HanziWriter || !window.pinyinPro) throw new Error('字帖工具未加载，请刷新页面重试。');
    const unique = [...new Set(chars)];
    const results = await Promise.allSettled(unique.map(fetchCharacter));
    if (sequence !== loadSequence) return;
    const data = new Map();
    const missing = [];
    const failed = [];
    results.forEach((result, index) => {
      const char = unique[index];
      if (result.status === 'rejected') failed.push(char);
      else if (!result.value) missing.push(char);
      else data.set(char, result.value);
    });
    const warnings = [];
    if (missing.length) warnings.push('暂未收录“' + missing.join('、') + '”的笔顺，请换个字试试。');
    if (failed.length) warnings.push('“' + failed.join('、') + '”加载失败，请检查网络后重试。');
    message.textContent = warnings.join(' ');
    if (!data.size) return;

    // 同课相邻字不一定组成词语，教材模式保留字表中每个字的目标读音。
    const readings = course?.readings || pinyinPro.pinyin(chars.join(''), { type: 'array' });
    lessons = chars.map((char, i) => ({
      char, data: data.get(char), reading: readings[i] === char ? '' : (readings[i] || '')
    })).filter(item => item.data);
    lessons.forEach((lesson, i) => {
      lesson.sheet = makeSheet(lesson, i, lessons.length, course?.label);
      lesson.tab = document.createElement('button');
      lesson.tab.textContent = lesson.char;
      lesson.tab.setAttribute('aria-label', '第 ' + (i + 1) + ' 个字，' + lesson.char);
      lesson.tab.addEventListener('click', () => selectLesson(lesson));
    });
    tabs.replaceChildren(...lessons.map(item => item.tab));
    tabs.hidden = lessons.length === 1;
    $('#sheets').replaceChildren(...lessons.map(item => item.sheet));
    setGrid(gridType);
    content.hidden = false;
    await selectLesson(lessons[0]);
    if (sequence !== loadSequence) return;
    printButton.disabled = false;
    return lessons.map(({ char, reading, data }) => ({
      character: char, pinyin: reading, strokeCount: data.strokes.length
    }));
  } catch (error) {
    if (sequence !== loadSequence) return;
    content.hidden = true;
    tabs.hidden = true;
    message.textContent = error.message;
    input.focus();
  }
}

input.addEventListener('input', updateCount);
form.addEventListener('submit', event => {
  event.preventDefault();
  loadCharacters(input.value);
});
document.querySelectorAll('.examples button').forEach(button => {
  button.addEventListener('click', () => {
    input.value = button.textContent;
    updateCount();
    loadCharacters(input.value);
  });
});
printButton.addEventListener('click', () => window.print());

if (document.modelContext?.registerTool) {
  Promise.resolve(document.modelContext.registerTool({
    name: 'generate_hanzi_copybook',
    title: '生成汉字字帖',
    description: '为 1～4 个汉字生成每个字的拼音、逐笔笔顺和田字格练习。',
    inputSchema: {
      type: 'object',
      properties: { characters: { type: 'string', description: '1～4 个汉字' } },
      required: ['characters'], additionalProperties: false
    },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    async execute({ characters }) {
      if (typeof characters !== 'string') throw new Error('请输入 1～4 个汉字。');
      parseCharacters(characters);
      input.value = characters.trim();
      updateCount();
      const result = await loadCharacters(characters);
      if (!result) throw new Error(message.textContent || '字帖生成失败');
      return { characters: result };
    }
  })).catch(() => {});
}
loadCharacters(input.value);
