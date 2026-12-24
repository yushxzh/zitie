'use strict';

const reviewDialog = $('#review-dialog');
const storageKey = 'zitie.review';
let reviewList = [];
let previousPractice;
let canSave = true;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) {
    reviewList = saved.filter(item => item && /^\p{Script=Han}$/u.test(item.char) &&
      typeof item.reading === 'string' && typeof item.source === 'string');
  }
} catch {
  canSave = false;
}

function isSameReading(a, b) {
  return a.char === b.char && a.reading === b.reading;
}

function updateReviewButton() {
  $('#review-count').hidden = !reviewList.length;
  $('#review-count').textContent = reviewList.length;
  if (!current?.sheet) return;
  const saved = reviewList.some(item => isSameReading(item, current));
  const button = current.sheet.querySelector('.save-char');
  button.setAttribute('aria-pressed', saved);
  button.setAttribute('aria-label', saved ? '从复习本移除“' + current.char + '”' : '将“' + current.char + '”加入复习本');
  button.querySelector('span').textContent = saved ? '已加入' : '加入复习';
}

function saveReview() {
  try {
    if (reviewList.length) localStorage.setItem(storageKey, JSON.stringify(reviewList));
    else localStorage.removeItem(storageKey);
    canSave = true;
  } catch {
    canSave = false;
  }
  updateReviewButton();
  if (!canSave) message.textContent = '当前浏览器无法保存，复习字仅在本次打开期间可用。';
}

function toggleReview() {
  const index = reviewList.findIndex(item => isSameReading(item, current));
  if (index === -1) {
    reviewList.unshift({
      char: current.char, reading: current.reading,
      source: practice.context?.label || '自由练习'
    });
  } else {
    reviewList.splice(index, 1);
  }
  saveReview();
}

function showReview() {
  const note = $('#review-note');
  const list = $('#review-list');
  const start = $('#review-start');
  const selected = new Set(reviewList.slice(0, manualLimit));
  function update() {
    note.textContent = reviewList.length ? '勾选要复习的字，每次最多 24 个。不同读音分开保留。' :
      '还没有复习字。查字或选课后，在字旁点「加入复习」，就能把不同课的难字放在一起。';
    if (!canSave) note.textContent += ' 当前浏览器无法保存记录。';
    start.disabled = selected.size === 0;
    start.textContent = '复习选中的 ' + selected.size + ' 个字';
    $('#review-all').textContent = reviewList.length > manualLimit ? '选前 24 个' : '全选';
    $('#review-tools').hidden = start.hidden = !reviewList.length;
    list.replaceChildren(...reviewList.map(item => {
      const row = document.createElement('div');
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = selected.has(item);
      box.disabled = !box.checked && selected.size >= manualLimit;
      box.onchange = () => {
        if (box.checked) selected.add(item);
        else selected.delete(item);
        update();
        list.children[reviewList.indexOf(item)].querySelector('input').focus({ preventScroll: true });
      };
      const origin = document.createElement('small');
      origin.textContent = item.source;
      label.append(box, item.char + '  ' + item.reading, origin);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '移除';
      remove.onclick = () => {
        selected.delete(item);
        reviewList.splice(reviewList.indexOf(item), 1);
        saveReview();
        update();
      };
      row.append(label, remove);
      return row;
    }));
  }
  $('#review-all').onclick = () => {
    selected.clear();
    reviewList.slice(0, manualLimit).forEach(item => selected.add(item));
    update();
  };
  $('#review-none').onclick = () => { selected.clear(); update(); };
  $('#review-clear').onclick = () => {
    if (!confirm('清空本机复习本里的全部汉字？')) return;
    reviewList = [];
    selected.clear();
    saveReview();
    update();
  };
  start.onclick = () => {
    const entries = reviewList.filter(item => selected.has(item));
    if (practice.context?.mode !== 'review') {
      const context = { ...practice.context };
      if (practice.ready) {
        context.focusIndex = current.position;
        if (!practice.notice) context.readings = lessons.map(item => item.reading);
      }
      previousPractice = { value: practice.value, context };
    }
    reviewDialog.close();
    loadCharacters(entries.map(item => item.char).join(''), {
      mode: 'review', title: '复习本', label: '复习本 · 自选练习',
      readings: entries.map(item => item.reading)
    });
  };
  update();
  reviewDialog.showModal();
}

$('#review-button').onclick = $('#choose-review').onclick = showReview;
$('#close-review').onclick = () => reviewDialog.close();
$('#back-practice').onclick = () => {
  loadCharacters(previousPractice.value, previousPractice.context);
};
updateReviewButton();
