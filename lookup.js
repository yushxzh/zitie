'use strict';

const lookupDialog = $('#lookup-dialog');
let syllableIndex;

async function lookupPinyin(query) {
  const value = query.toLowerCase().replaceAll('v', 'ü');
  const numbered = /[0-5]$/.test(value) ? value : pinyinPro.convert(value, { format: 'symbolToNum' });
  const base = numbered.slice(0, -1);
  const tone = /[0-5]$/.test(value) || numbered.at(-1) !== '0' ? Number(numbered.at(-1)) % 5 : -1;
  $('#lookup-title').textContent = '按拼音找字 · ' + query;
  const note = $('#lookup-note');
  const tones = $('#tones');
  const matches = $('#matches');
  note.textContent = '正在查找…';
  tones.replaceChildren();
  matches.replaceChildren();
  lookupDialog.showModal();
  try {
    if (!syllableIndex) {
      const result = await fetch('characters.txt');
      if (!result.ok) throw new Error();
      const chars = (await result.text()).trim();
      const readings = pinyinPro.polyphonic(chars, { type: 'array' });
      const index = new Map();
      Array.from(chars).forEach((char, i) => {
        for (const reading of readings[i].filter(Boolean)) {
          const code = pinyinPro.convert(reading, { format: 'symbolToNum' });
          const key = code.slice(0, -1);
          if (!index.has(key)) index.set(key, []);
          index.get(key).push({ char, reading, tone: Number(code.at(-1)) });
        }
      });
      syllableIndex = index;
    }
  } catch {
    note.textContent = '拼音索引加载失败，请重试，或用输入法直接输入汉字。';
    return;
  }
  if (!lookupDialog.open || input.value.trim() !== query) return;
  const choices = syllableIndex.get(base) || [];
  if (!choices.length) {
    note.textContent = '请试试单个字的拼音，如 yi、yi4 或 yì。也可以用“说词查字”。';
    return;
  }
  function show(selected) {
    for (const button of tones.children) button.setAttribute('aria-pressed', Number(button.value) === selected);
    const visible = choices.filter(option => selected === -1 || option.tone === selected);
    note.textContent = visible.length ? '点选要写的字，查看笔顺。' : '该声调暂无匹配，请换一个声调。';
    matches.replaceChildren(...visible.map(({ char, reading }) => {
      const button = document.createElement('button');
      button.type = 'button';
      const caption = document.createElement('small');
      caption.textContent = reading;
      button.append(char, caption);
      button.onclick = () => {
        lookupDialog.close();
        useVoicePhrase(char, reading);
      };
      return button;
    }));
    matches.scrollTop = 0;
  }
  for (const n of [-1, 1, 2, 3, 4, 0]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = n;
    button.textContent = ['轻声', '一声', '二声', '三声', '四声'][n] || '全部';
    button.disabled = n !== -1 && !choices.some(option => option.tone === n);
    button.onclick = () => show(n);
    tones.append(button);
  }
  show(tone);
}
$('#close-lookup').onclick = () => lookupDialog.close();
