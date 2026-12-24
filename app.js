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
let practice;
let hideReading = false;
const corrections = new Map();
const manualLimit = 24;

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

function makeSheet(lesson) {
  const { char, data, reading } = lesson;
  const sheet = $('#character-template').content.firstElementChild.cloneNode(true);
  const count = data.strokes.length;
  const { symbols, draw } = makeGlyphs(data.strokes, 'active');
  sheet.prepend(symbols);
  sheet.querySelector('h2').textContent = char;
  sheet.querySelector('.stroke-count').textContent = '共 ' + count + ' 画';
  const edit = sheet.querySelector('.edit-pinyin');
  edit.querySelector('span').textContent = reading;
  edit.setAttribute('aria-label', '修改“' + char + '”的拼音');
  edit.addEventListener('click', () => {
    if (edit.classList.contains('covered')) {
      edit.classList.remove('covered');
      edit.setAttribute('aria-label', '修改“' + char + '”的拼音');
    } else {
      editReading();
    }
  });
  sheet.querySelector('.save-char').addEventListener('click', toggleReview);
  sheet.classList.add('active');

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
  for (let i = 0; i < 8; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid';
    if (i < 3) cell.append(draw());
    if (i === 1 || i === 2) cell.classList.add('trace');
    practice.append(cell);
  }
  return sheet;
}

function setGrid(type) {
  gridType = type;
  content.classList.toggle('rice-grid', type === 'mi');
  document.querySelectorAll('[data-grid]').forEach(button => {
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
  if (practice.context?.id) corrections.set(current.key, current.reading);
  updateTabLabels();
  updateReviewButton();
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
  if (stage.getBoundingClientRect().top < $('header').offsetHeight) stage.scrollIntoView({ block: 'nearest' });
  setPlayback('replay', '重播笔顺');
  await writer.showCharacter({ duration: 0 });
  if (id !== animation) return;
  button.classList.add('demonstrating');
  await writer.highlightStroke(index);
  button.classList.remove('demonstrating');
}

async function selectLesson(lesson) {
  if (current) current.sheet = null;
  current = lesson;
  for (const item of lessons) {
    item.tab.setAttribute('aria-pressed', item === lesson);
  }
  // 屏幕只保留正在看的字，打印时再按勾选范围生成整份纸面。
  current.sheet = makeSheet(lesson);
  $('#sheets').replaceChildren(current.sheet);
  const index = lessons.indexOf(lesson);
  $('#prev-char').hidden = $('#next-char').hidden = lessons.length === 1;
  $('#prev-char').disabled = index === 0;
  $('#next-char').disabled = index === lessons.length - 1;
  setGrid(gridType);
  updateReviewButton();
  updateReading();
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
  if (reducedMotion.matches || hideReading) {
    setPlayback('replay', '播放笔顺');
    writer.showCharacter({ duration: 0 });
  } else {
    replay();
  }
}

function hasOtherReading(item) {
  return lessons.some(other => other.char === item.char && other.reading !== item.reading);
}

function updateTabLabels() {
  lessons.forEach((item, index) => {
    const distinguish = !hideReading && hasOtherReading(item);
    item.tab.textContent = item.char;
    if (distinguish) {
      const caption = document.createElement('small');
      caption.textContent = item.reading || '未注音';
      item.tab.append(caption);
    }
    item.tab.setAttribute('aria-label', '第 ' + (index + 1) + ' 个字，' + item.tab.textContent);
  });
}

function updateReading() {
  const edit = current.sheet.querySelector('.edit-pinyin');
  edit.classList.toggle('covered', hideReading);
  edit.setAttribute('aria-label', hideReading ? '点开核对读音' : '修改“' + current.char + '”的拼音');
  $('#hide-reading').textContent = hideReading ? '显示拼音' : '遮住拼音';
  $('#hide-reading').setAttribute('aria-pressed', hideReading);
}

$('#hide-reading').addEventListener('click', () => {
  hideReading = !hideReading;
  updateReading();
  updateTabLabels();
});
$('#prev-char').onclick = () => selectLesson(lessons[lessons.indexOf(current) - 1]);
$('#next-char').onclick = () => selectLesson(lessons[lessons.indexOf(current) + 1]);

function parseCharacters(value) {
  const parts = value.split(/[\s\p{P}]+/u).filter(Boolean);
  const chars = Array.from(parts.join(''));
  if (!chars.length || chars.some(char => !/^\p{Script=Han}$/u.test(char))) {
    throw new Error('请输入汉字，或输入一个字的拼音，如 hang2。');
  }
  if (chars.length > manualLimit) throw new Error('一次最多 24 个字，请分两次查。');
  return { chars, parts };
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
  const count = (input.value.match(/\p{Script=Han}/gu) || []).length;
  $('#input-count').textContent = count;
  $('.counter').hidden = count < 5;
  form.classList.toggle('over-limit', count > manualLimit);
}

function canPrint() {
  return practice?.ready && (form.hidden || input.value === practice.input);
}

function updateDraft() {
  updateCount();
  if (form.hidden || !practice) return;
  const changed = input.value !== practice.input;
  printButton.disabled = !canPrint();
  $('#sheet-actions').hidden = !canPrint();
  message.textContent = changed ? '点「查字」更新下方字帖，当前内容暂不可打印。' : practice.notice;
  $('#retry-load').hidden = changed || !practice.retry;
}

async function loadCharacters(value, context) {
  const sequence = ++loadSequence;
  const inCourse = context?.mode === 'course';
  const inReview = context?.mode === 'review';
  // 从复习本返回或重试时，输入框中可能还有用户未提交的草稿。
  practice = { value, context, input: context?.example ? '' : value, ready: false, notice: '正在准备字帖…' };
  form.hidden = inCourse || inReview;
  $('#course-path').hidden = $('#course-controls').hidden = $('#course-kind').hidden = !inCourse;
  $('#review-controls').hidden = !inReview;
  $('#page-title').textContent = context?.title || '汉字笔顺字帖';
  $('#set-info').hidden = $('#sheet-actions').hidden = $('#retry-load').hidden = true;
  printButton.disabled = content.hidden = tabs.hidden = true;
  message.textContent = practice.notice;
  try {
    const { chars, parts } = parseCharacters(value);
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
    if (missing.length) warnings.push('暂未收录“' + missing.join('、') + '”的笔顺。');
    if (failed.length) warnings.push('“' + failed.join('、') + '”加载失败。');
    practice.notice = warnings.join(' ');
    practice.retry = failed.length > 0;
    message.textContent = practice.notice;
    $('#retry-load').hidden = !practice.retry;
    if (!data.size) return;

    // 词语按输入的分隔符分别注音，教材和复习字保留对应的读音。
    const readings = context?.readings || parts.flatMap(part => pinyinPro.pinyin(part, { type: 'array' }));
    lessons = chars.map((char, i) => {
      const key = context?.id + ':' + i;
      const reading = corrections.get(key) ?? (readings[i] === char ? '' : readings[i] || '');
      return { char, key, position: i, data: data.get(char), reading };
    }).filter(item => item.data);
    lessons.forEach(lesson => {
      lesson.tab = document.createElement('button');
      lesson.tab.addEventListener('click', () => selectLesson(lesson));
    });
    tabs.replaceChildren(...lessons.map(item => item.tab));
    tabs.hidden = lessons.length === 1;
    hideReading = context?.kind === 'read';
    updateTabLabels();
    $('#set-info').hidden = false;
    $('#set-heading').textContent = context?.example ? '示例字 · 永' :
      lessons.length > 1 ? '点字查看笔顺 · 共 ' + lessons.length + ' 字' : '查看笔顺';
    content.hidden = false;
    await selectLesson(lessons.find(l => l.position === context?.focusIndex) ||
      lessons.find(l => l.char === context?.focusChar) || lessons[0]);
    if (sequence !== loadSequence) return;
    practice.ready = true;
    resetPrintSettings();
    printButton.disabled = !canPrint();
    $('#sheet-actions').hidden = !canPrint();
    if (!form.hidden) updateDraft();
    return lessons.map(({ char, reading, data }) => ({
      character: char, pinyin: reading, strokeCount: data.strokes.length
    }));
  } catch (error) {
    if (sequence !== loadSequence) return;
    practice.ready = false;
    content.hidden = tabs.hidden = $('#set-info').hidden = true;
    message.textContent = practice.notice = error.message;
    if (!form.hidden) input.focus();
  }
}

function useVoicePhrase(phrase, reading) {
  input.value = phrase;
  updateCount();
  loadCharacters(phrase, reading ? { readings: [reading] } : undefined);
}

$('#retry-load').onclick = () => loadCharacters(practice.value, practice.context);
$('#manual-mode').onclick = () => {
  input.value = '';
  loadCharacters('永', { example: true });
  input.focus();
};
input.addEventListener('input', updateDraft);
input.addEventListener('paste', event => {
  const text = event.clipboardData?.getData('text');
  if (text && /[\r\n]/.test(text)) {
    event.preventDefault();
    input.setRangeText(text.replace(/[\r\n]+/g, ' '), input.selectionStart, input.selectionEnd, 'end');
    updateDraft();
  }
});
form.addEventListener('submit', event => {
  event.preventDefault();
  input.blur();
  if (/^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+[0-5]?$/iu.test(input.value.trim())) {
    lookupPinyin(input.value.trim());
  } else {
    loadCharacters(input.value);
  }
});
$('#examples-button').onclick = () => $('#examples-dialog').showModal();
$('#close-examples').onclick = () => $('#examples-dialog').close();
document.querySelectorAll('.examples button').forEach(button => {
  button.onclick = () => {
    $('#examples-dialog').close();
    useVoicePhrase(button.textContent);
  };
});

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
      if (!/^\p{Script=Han}{1,4}$/u.test(characters.trim())) throw new Error('请输入 1～4 个汉字。');
      input.value = characters.trim();
      updateCount();
      const result = await loadCharacters(input.value);
      if (!result) throw new Error(message.textContent || '字帖生成失败');
      return { characters: result };
    }
  })).catch(() => {});
}
document.addEventListener('DOMContentLoaded', () => loadCharacters('永', { example: true }));
