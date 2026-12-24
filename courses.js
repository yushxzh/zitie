'use strict';

{
  const dialog = $('#course-dialog');
  const edition = $('#edition');
  const grade = $('#grade');
  const term = $('#term');
  const unit = $('#unit');
  const query = $('#course-query');
  const catalog = $('#course-list');
  const note = $('#edition-note');
  const previous = $('#previous-course');
  const next = $('#next-course');
  const resume = $('#resume-course');
  const forget = $('#forget-course');
  const storageKey = 'zitie.lastCourse';
  const names = { all: '全部', write: '会写字', read: '会认字' };
  const editions = new Map();
  let filter = 'all';
  let catalogBook;
  let active;

  function bookCode() {
    return grade.value + term.value;
  }

  function unitName(number) {
    return '第' + '一二三四五六七八'[number - 1] + '单元';
  }

  async function getBook(year, code) {
    if (!editions.has(year)) {
      const request = fetch('curriculum/' + year + '.json').then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      }).catch(error => {
        editions.delete(year);
        throw error;
      });
      editions.set(year, request);
    }
    const data = await editions.get(year);
    if (!Array.isArray(data?.books?.[code]) || !Array.isArray(data.early)) {
      editions.delete(year);
      throw new Error();
    }
    const level = '一二三四五六'[code[0] - 1] + '年级' + (code[1] === 'A' ? '上册' : '下册');
    const early = data.early.includes(code);
    const name = (year === '2024' ? '统编新版' : '统编旧版') + ' · ' + level + (early ? '（早期版）' : '');
    return { edition: year, code, level, name, early, items: data.books[code], source: data.source, license: data.license };
  }

  function offerResume(book, item, kind) {
    resume.textContent = '继续练习 · ' + book.name + ' · ' + item.title + ' · ' + names[kind];
    resume.onclick = () => showCourse(book, item, 'all', kind);
    resume.hidden = forget.hidden = false;
  }

  function clearCourse() {
    resume.hidden = forget.hidden = true;
    resume.textContent = '';
    resume.onclick = null;
    try { localStorage.removeItem(storageKey); } catch { /* 浏览器可能禁用本地存储 */ }
  }

  async function restoreCourse() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      clearCourse();
      return;
    }
    if (saved === null) return;
    const { edition: year, code, index, kind, title } = saved;
    if (!['2016', '2024'].includes(year) || typeof code !== 'string' || !/^[1-6][AB]$/.test(code) ||
        !Number.isInteger(index) || !['read', 'write'].includes(kind)) return clearCourse();
    let book;
    try {
      book = await getBook(year, code);
    } catch {
      // 临时断网时保留记录，下次访问再恢复。
      return;
    }
    if (active) return;
    const item = book.items[index];
    if (!item?.[kind] || item.title !== title) return clearCourse();
    if (!dialog.open) {
      edition.value = year;
      grade.value = code[0];
      term.value = code[1];
    }
    offerResume(book, item, kind);
  }

  function setKinds(group, selected, items) {
    for (const button of group.querySelectorAll('[data-kind]')) {
      const kind = button.dataset.kind;
      const count = kind === 'all' ? items.length : items.reduce((sum, item) => sum + (item[kind]?.length || 0), 0);
      button.disabled = !count;
      button.setAttribute('aria-pressed', kind === selected);
      button.textContent = names[kind] + (group.id === 'course-kind' ? ' ' + count : '');
    }
  }

  function showCourse(book, item, scope, selected, focusChar) {
    // “全部”按原课序翻页，明确筛选字表时跳过没有该类任务的课。
    const sequence = scope === 'all' ? book.items : book.items.filter(row => row[scope]);
    const kind = scope === 'all' ? (item[selected] ? selected : item.write ? 'write' : 'read') : scope;
    const index = sequence.indexOf(item);
    active = { book, item, kind, scope };
    previous.disabled = index === 0;
    next.disabled = index === sequence.length - 1;
    previous.onclick = () => showCourse(book, sequence[index - 1], scope, selected);
    next.onclick = () => showCourse(book, sequence[index + 1], scope, selected);
    const path = book.name + ' · ' + unitName(item.unit);
    $('#course-path').textContent = path;
    setKinds($('#course-kind'), kind, [item]);
    const courseIndex = book.items.indexOf(item);
    offerResume(book, item, kind);
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        edition: book.edition, code: book.code, index: courseIndex, kind, title: item.title
      }));
    } catch { /* 禁用存储时仅在当前页面保留续练入口 */ }
    loadCharacters(item[kind], {
      mode: 'course', kind, focusChar,
      id: [book.edition, book.code, courseIndex, kind].join(':'),
      title: item.title,
      label: path + ' · ' + item.title + ' · ' + names[kind],
      readings: item[kind + 'Pinyin'].trim().split(/\s+/)
    });
  }

  function matchesTitle(title, text) {
    const number = /^(识字|拼音|第)?(\d+)(课?)$/.exec(text);
    if (number) {
      const match = /^(识字|拼音|第)(\d+)/.exec(title);
      const prefix = number[1] || (number[3] && '第');
      return match && (!prefix || prefix === match[1]) && Number(number[2]) === Number(match[2]);
    }
    return title.replace(/\s+/g, '').toLowerCase().includes(text);
  }

  function courseButton(book, item, text) {
    const kinds = ['write', 'read'].filter(kind => item[kind]);
    const match = /^\p{Script=Han}$/u.test(text) &&
      kinds.find(kind => (filter === 'all' || filter === kind) && item[kind].includes(text));
    if (!match && !matchesTitle(item.title, text)) return;
    const preferred = match || (active?.item === item ? active.kind : undefined);
    const kind = filter === 'all' ? preferred || kinds[0] : filter;
    const button = document.createElement('button');
    button.type = 'button';
    if (active?.item === item && (filter === 'all' || active.kind === filter)) button.setAttribute('aria-current', 'true');
    const summary = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.title;
    const counts = document.createElement('small');
    const count = key => (key === 'write' ? '会写 ' : '会认 ') + item[key].length;
    counts.textContent = kinds.length === 1 ? '仅' + count(kind) :
      count(kind) + ' · ' + count(kind === 'write' ? 'read' : 'write');
    summary.append(title, counts);
    const chars = document.createElement('span');
    if (match) {
      const pos = item[kind].indexOf(text);
      const mark = document.createElement('mark');
      mark.textContent = text;
      chars.append(item[kind].slice(0, pos), mark, item[kind].slice(pos + text.length));
    } else {
      chars.textContent = item[kind];
    }
    button.append(summary, chars);
    button.addEventListener('click', () => {
      dialog.close();
      showCourse(book, item, filter, preferred, match ? text : undefined);
    });
    return button;
  }

  function renderCatalog(resetUnit = false) {
    if (!catalogBook) return;
    const { items, early } = catalogBook;
    const notes = [];
    if (early) notes.push('早期版，课次和字表待与正式教材核对，部分课次仅显示课号。');
    if (!items.some(item => item.read)) {
      if (filter === 'read') filter = 'all';
      notes.push('本册没有单列识字表，仅提供会写字。');
    }
    note.textContent = notes.join(' ');
    setKinds($('#catalog-kind'), filter, items);
    const available = filter === 'all' ? items : items.filter(item => item[filter]);
    const units = [...new Set(available.map(item => item.unit))];
    const selectedUnit = Number(unit.value);
    unit.replaceChildren(new Option('全部单元', ''), ...units.map(n => new Option(unitName(n), n)));
    if (!resetUnit && units.includes(selectedUnit)) unit.value = selectedUnit;
    unit.disabled = false;
    $('#course-source').textContent = catalogBook.license;
    $('#course-source').href = catalogBook.source;
    $('#course-license').href = 'licenses/CURRICULUM_' + edition.value + '.txt';

    const fragment = document.createDocumentFragment();
    const text = query.value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
    let lastUnit;
    for (const item of available) {
      if (unit.value && item.unit !== Number(unit.value)) continue;
      const button = courseButton(catalogBook, item, text);
      if (!button) continue;
      if (item.unit !== lastUnit) {
        lastUnit = item.unit;
        const heading = document.createElement('h3');
        heading.textContent = unitName(item.unit);
        fragment.append(heading);
      }
      fragment.append(button);
    }
    if (!fragment.childElementCount) {
      const empty = document.createElement('p');
      empty.textContent = '没有找到匹配的课次，请换个关键词或调整筛选。';
      fragment.append(empty);
    }
    catalog.replaceChildren(fragment);
    catalog.scrollTop = 0;
  }

  async function loadEdition() {
    const year = edition.value;
    const code = bookCode();
    catalogBook = undefined;
    catalog.replaceChildren();
    unit.disabled = true;
    note.textContent = '正在加载教材目录…';
    $('#course-source').removeAttribute('href');
    $('#course-license').removeAttribute('href');
    try {
      const book = await getBook(year, code);
      if (year !== edition.value || code !== bookCode()) return;
      catalogBook = book;
      renderCatalog(true);
    } catch {
      if (year !== edition.value || code !== bookCode()) return;
      note.textContent = '教材目录加载失败，请检查网络。';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '重新加载';
      retry.onclick = loadEdition;
      catalog.replaceChildren(retry);
    }
  }

  dialog.querySelectorAll('.book-filters select').forEach(select => {
    select.addEventListener('change', loadEdition);
  });
  unit.addEventListener('change', () => renderCatalog());
  query.addEventListener('input', () => renderCatalog());
  $('#catalog-kind').addEventListener('click', event => {
    if (!event.target.dataset.kind) return;
    filter = event.target.dataset.kind;
    renderCatalog();
  });
  $('#course-kind').addEventListener('click', event => {
    const kind = event.target.dataset.kind;
    if (kind && kind !== active.kind) showCourse(active.book, active.item, active.scope === 'all' ? 'all' : kind, kind);
  });
  document.querySelectorAll('.open-courses').forEach(button => {
    button.addEventListener('click', async () => {
      query.value = '';
      filter = 'all';
      if (active) {
        edition.value = active.book.edition;
        grade.value = active.book.code[0];
        term.value = active.book.code[1];
        if (!$('#course-controls').hidden) filter = active.scope;
      }
      dialog.showModal();
      await loadEdition();
      if (dialog.open) catalog.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    });
  });
  $('#close-courses').addEventListener('click', () => dialog.close());
  forget.addEventListener('click', clearCourse);
  restoreCourse();
}
