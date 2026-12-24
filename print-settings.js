'use strict';

const printDialog = $('#print-dialog');
const preview = $('#paper-preview');
const paper = $('#print-pages');
const showPinyin = $('#print-pinyin');
const skipMissing = $('#skip-missing');
const layouts = { rows: '每字一行', detail: '单字详练', cards: '认读卡' };

function resetPrintSettings() {
  const layout = practice.context?.kind === 'read' ? 'cards' :
    lessons.length === 1 && !practice.context?.kind ? 'detail' : 'rows';
  $('#print-layout [value="' + layout + '"]').checked = true;
  showPinyin.checked = layout !== 'cards';
  skipMissing.checked = false;
  $('.missing-warning').hidden = !practice.notice;
  $('.missing-warning span').textContent = practice.notice + '仅打印已加载的字';
  for (const item of lessons) item.print = true;
  updatePrintSummary();
}

function printPlan() {
  const items = lessons.filter(item => item.print);
  const layout = $('#print-layout input:checked').value;
  const options = {
    layout, grid: gridType, showPinyin: showPinyin.checked,
    label: practice.context?.label || (practice.context?.example ? '示例字' : '自由练习')
  };
  const count = printPageCount(items.length, layout);
  const summary = items.length + ' 字 · A4 ' + count + ' 页';
  const blocked = !items.length || (practice.notice && !skipMissing.checked);
  return { items, options, summary, blocked };
}

function updatePrintSummary() {
  const { items, options, summary, blocked } = printPlan();
  $('#paper-summary').textContent = layouts[options.layout] + ' · ' + summary;
  if (!printDialog.open) return;
  $('#print-grid').hidden = options.layout === 'cards';
  $('#print-summary').textContent = summary;
  $('#print-confirm').disabled = Boolean(blocked);
  $('#print-chars').replaceChildren(...lessons.map((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = item.char;
    if (hasOtherReading(item)) {
      const caption = document.createElement('small');
      caption.textContent = item.reading || '未注音';
      button.append(caption);
    }
    button.setAttribute('aria-label', '第 ' + (index + 1) + ' 个字，' + item.char + ' ' + item.reading);
    button.setAttribute('aria-pressed', item.print);
    button.onclick = () => {
      item.print = !item.print;
      updatePrintSummary();
      $('#print-chars').children[index].focus({ preventScroll: true });
    };
    return button;
  }));
  if (items.length) renderPrintPages(preview, items, options);
  else preview.textContent = '至少选一个字，才能预览和打印。';
}

function openPrint() {
  if (!canPrint()) return;
  printDialog.showModal();
  updatePrintSummary();
  preview.scrollTop = 0;
}

printButton.onclick = $('#configure-print').onclick = openPrint;
$('#close-print').onclick = () => printDialog.close();
printDialog.addEventListener('close', () => preview.replaceChildren());
$('#print-layout').onchange = event => {
  showPinyin.checked = event.target.value !== 'cards';
  updatePrintSummary();
};
showPinyin.onchange = skipMissing.onchange = updatePrintSummary;
$('#print-grid').onclick = event => {
  if (event.target.dataset.grid) setGrid(event.target.dataset.grid);
  updatePrintSummary();
};
for (const action of ['all', 'current', 'none']) {
  $('#print-' + action).onclick = () => {
    for (const item of lessons) item.print = action === 'all' || (action === 'current' && item === current);
    updatePrintSummary();
  };
}

// 浏览器快捷打印也要遵守当前范围，未提交的输入和漏字不能悄悄印出上一份。
window.addEventListener('beforeprint', () => {
  paper.replaceChildren();
  if (!canPrint()) {
    paper.textContent = '请先查字，等字帖加载完成后再打印。';
    return;
  }
  const { items, options, blocked } = printPlan();
  if (blocked) {
    paper.textContent = '请在「打印预览」中确认要打印的字。';
    return;
  }
  renderPrintPages(paper, items, options);
});
window.addEventListener('afterprint', () => paper.replaceChildren());
$('#print-confirm').onclick = () => {
  if (canPrint() && !printPlan().blocked) {
    printDialog.close();
    window.print();
  }
};
