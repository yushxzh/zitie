'use strict';

{
  const dialog = $('#course-dialog');
  const edition = $('#edition');
  const grade = $('#grade');
  const term = $('#term');
  const unit = $('#unit');
  const catalog = $('#course-list');
  const note = $('#edition-note');
  const previous = $('#previous-course');
  const next = $('#next-course');
  const names = { write: '会写字', read: '会认字' };
  const editions = new Map();
  const pending = new Set();
  let filter = 'write';
  let active;

  function bookCode() {
    return grade.value + term.value;
  }

  function unitName(number) {
    return '第' + '一二三四五六七八'[number - 1] + '单元';
  }

  function setKinds(group, selected, items) {
    for (const button of group.querySelectorAll('[data-kind]')) {
      const kind = button.dataset.kind;
      const count = items.reduce((sum, item) => sum + (item[kind]?.length || 0), 0);
      button.disabled = !count;
      button.setAttribute('aria-pressed', kind === selected);
      button.textContent = names[kind] + (group.id === 'course-kind' ? ' ' + count : '');
    }
  }

  function showCourse(book, item, kind) {
    // 目录尚未确认的选择不能影响已经打开的课程。
    const sequence = book.items.filter(row => row[kind]);
    const index = sequence.indexOf(item);
    active = { book, item, kind };
    previous.disabled = index === 0;
    next.disabled = index === sequence.length - 1;
    previous.onclick = () => showCourse(book, sequence[index - 1], kind);
    next.onclick = () => showCourse(book, sequence[index + 1], kind);
    const path = book.name + ' · ' + unitName(item.unit);
    $('#course-path').textContent = path;
    setKinds($('#course-kind'), kind, [item]);
    loadCharacters(item[kind], {
      title: item.title,
      label: path + ' · ' + item.title + ' · ' + names[kind],
      readings: item[kind + 'Pinyin'].trim().split(/\s+/)
    });
  }

  function renderCatalog(resetUnit = false) {
    const data = editions.get(edition.value);
    if (!data) return;
    const code = bookCode();
    const items = data.books[code];
    const early = data.early.includes(code);
    const name = (edition.value === '2024' ? '统编新版' : '统编旧版') + ' · ' +
      grade.selectedOptions[0].text + term.selectedOptions[0].text + (early ? '（早期版）' : '');
    const book = { code, edition: edition.value, items, name };
    const notes = [];
    if (early) notes.push('早期版，课次和字表待与正式教材核对，部分课次仅显示课号。');
    if (!items.some(item => item.read)) {
      filter = 'write';
      notes.push('本册没有单列识字表，仅提供会写字。');
    }
    note.textContent = notes.join(' ');
    setKinds($('#catalog-kind'), filter, items);
    const available = items.filter(item => item[filter]);
    const units = [...new Set(available.map(item => item.unit))];
    const selectedUnit = Number(unit.value);
    unit.replaceChildren(new Option('全部单元', ''), ...units.map(n => new Option(unitName(n), n)));
    if (!resetUnit && units.includes(selectedUnit)) unit.value = selectedUnit;
    unit.disabled = false;
    $('#course-source').textContent = data.license;
    $('#course-source').href = data.source;
    $('#course-license').href = 'licenses/CURRICULUM_' + edition.value + '.txt';

    const fragment = document.createDocumentFragment();
    let lastUnit;
    for (const item of available) {
      if (unit.value && item.unit !== Number(unit.value)) continue;
      if (item.unit !== lastUnit) {
        lastUnit = item.unit;
        const heading = document.createElement('h3');
        heading.textContent = unitName(item.unit);
        fragment.append(heading);
      }
      const button = document.createElement('button');
      button.type = 'button';
      if (active?.item === item && active.kind === filter) button.setAttribute('aria-current', 'true');
      const title = document.createElement('strong');
      title.textContent = item.title;
      const chars = document.createElement('span');
      chars.textContent = item[filter];
      button.append(title, chars);
      button.addEventListener('click', () => {
        dialog.close();
        showCourse(book, item, filter);
      });
      fragment.append(button);
    }
    catalog.replaceChildren(fragment);
    catalog.scrollTop = 0;
  }

  async function loadEdition() {
    const year = edition.value;
    if (!editions.has(year)) {
      catalog.replaceChildren();
      unit.disabled = true;
      note.textContent = '正在加载教材目录…';
      $('#course-source').removeAttribute('href');
      $('#course-license').removeAttribute('href');
      if (pending.has(year)) return;
      pending.add(year);
      try {
        const result = await fetch('curriculum/' + year + '.json');
        if (!result.ok) throw new Error();
        editions.set(year, await result.json());
      } catch {
        if (year !== edition.value) return;
        note.textContent = '教材目录加载失败，请检查网络。';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = '重新加载';
        retry.onclick = loadEdition;
        catalog.append(retry);
        return;
      } finally {
        pending.delete(year);
      }
    }
    if (year === edition.value) renderCatalog(true);
  }

  dialog.querySelectorAll('.book-filters select').forEach(select => {
    select.addEventListener('change', loadEdition);
  });
  unit.addEventListener('change', () => renderCatalog());
  $('#catalog-kind').addEventListener('click', event => {
    if (!event.target.dataset.kind) return;
    filter = event.target.dataset.kind;
    renderCatalog();
  });
  $('#course-kind').addEventListener('click', event => {
    const kind = event.target.dataset.kind;
    if (kind && kind !== active.kind) showCourse(active.book, active.item, kind);
  });
  document.querySelectorAll('.open-courses').forEach(button => {
    button.addEventListener('click', async () => {
      if (active) {
        edition.value = active.book.edition;
        grade.value = active.book.code[0];
        term.value = active.book.code[1];
        filter = active.kind;
      }
      dialog.showModal();
      await loadEdition();
      if (dialog.open) catalog.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    });
  });
  $('#close-courses').addEventListener('click', () => dialog.close());
  $('#manual-mode').addEventListener('click', () => {
    active = undefined;
    loadCharacters(input.value);
    input.focus();
  });
}
