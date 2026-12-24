'use strict';

const pageSizes = { rows: 12, detail: 1, cards: 20 };

function printPageCount(count, layout) {
  return Math.ceil(count / pageSizes[layout]);
}

function renderPrintPages(root, items, { layout, grid, label, showPinyin }) {
  const pages = document.createDocumentFragment();
  const size = pageSizes[layout];
  const total = printPageCount(items.length, layout);
  const transform = HanziWriter.getScalingTransform(100, 100, 6).transform;

  for (let page = 0; page < total; page++) {
    const batch = items.slice(page * size, (page + 1) * size);
    // 预览和打印均以毫米为单位，页高留 1mm 余量以免浏览器取整多出空白页。
    const paper = svgElement('svg', { class: 'paper-page', viewBox: '0 0 186 272' });
    const defs = svgElement('defs');
    paper.append(defs);
    const prefix = root.id + '-' + page + '-';
    const guide = svgElement('g', { id: prefix + 'guide', fill: 'none' });
    guide.append(
      svgElement('rect', { x: .6, y: .6, width: 98.8, height: 98.8, stroke: '#82948d', 'stroke-width': 1.2 }),
      svgElement('path', {
        d: 'M0 50H100M50 0V100' + (grid === 'mi' ? 'M0 0L100 100M100 0L0 100' : ''),
        stroke: '#acb9b3', 'stroke-width': .85, 'stroke-dasharray': '3 3'
      })
    );
    defs.append(guide);

    function text(value, x, y, fontSize, maxWidth, anchor = 'middle', bold = false) {
      if (!value) return;
      // 手改读音和长课名也需要留在各自的栏内。
      const units = Array.from(value).reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .72 : 1.04), 0);
      const node = svgElement('text', {
        x, y, 'text-anchor': anchor, 'font-weight': bold ? 600 : 400,
        'font-size': Math.min(fontSize, maxWidth / units)
      });
      node.textContent = value;
      paper.append(node);
    }

    function stamp(id, x, y, width, fill = '#161d1b') {
      paper.append(svgElement('use', {
        href: '#' + prefix + id, transform: 'translate(' + x + ' ' + y + ') scale(' + width / 100 + ')', fill
      }));
    }

    function cell(x, y, width, glyph, trace = false) {
      stamp('guide', x, y, width);
      if (glyph) stamp(glyph, x, y, width, trace ? '#dba29d' : undefined);
    }

    const titles = { rows: '写字练习', cards: '认读卡' };
    text(titles[layout], .2, 6, 5.5, 40, 'start', true);
    text((page + 1) + ' / ' + total, 185.8, 6, 3.8, 28, 'end');
    text(label, .2, 12.6, 3.5, 185, 'start');
    paper.append(svgElement('path', { d: 'M0 15.5H186', stroke: '#788680', 'stroke-width': .25 }));

    batch.forEach(({ char, reading, data }, i) => {
      const id = 'char-' + i;
      const strokes = data.strokes;
      const glyph = svgElement('g', { id: prefix + id, transform });
      strokes.forEach(d => glyph.append(svgElement('path', { d })));
      defs.append(glyph);
      const pinyin = showPinyin && reading;
      const count = strokes.length + ' 画';
      if (layout === 'rows') {
        const y = 19 + i * 21;
        text(pinyin, 10.5, y + 8, 4.5, 20);
        text(count, 10.5, y + (pinyin ? 14.5 : 11), 3.4, 20);
        for (let j = 0; j < 8; j++) cell(23.5 + j * 20.5, y, 19, j < 3 && id, j > 0);
      } else if (layout === 'cards') {
        const x = 23.25 + (i % 4) * 46.5;
        const y = 19 + Math.floor(i / 4) * 50;
        paper.append(svgElement('rect', {
          x: x - 23.1, y, width: 46.2, height: 49.8, fill: 'none',
          stroke: '#929292', 'stroke-width': .22, 'stroke-dasharray': '1.1 1.1'
        }));
        text(pinyin, x, y + 9, 5.6, 43);
        stamp(id, x - 17.5, y + (pinyin ? 12 : 7.5), 35);
      } else {
        text(char, 1, 6.3, 6, 8, 'start', true);
        text(pinyin, 33, 6, 4.4, 33);
        text(count, 54, 6, 3.6, 14, 'start');
        text('逐笔笔顺', .2, 23, 4, 38, 'start', true);
        strokes.forEach((d, n) => {
          // 每一步只在上一步的基础上补一笔，减少长笔画汉字的重复路径。
          const step = svgElement('g', { id: prefix + 'step-' + n });
          if (n) step.append(svgElement('use', { href: '#' + prefix + 'step-' + (n - 1) }));
          step.append(svgElement('path', { d, transform }));
          defs.append(step);
          const x = n % 10 * 18.75;
          const y = 27 + Math.floor(n / 10) * 23;
          cell(x, y, 17, 'step-' + n);
          text(String(n + 1), x + 8.5, y + 20.8, 3, 12);
        });
        const lines = Math.ceil(strokes.length / 10);
        text('描红与临写', .2, 33 + 23 * lines, 4, 38, 'start', true);
        for (let r = 0; r < 10 - lines; r++) {
          for (let j = 0; j < 8; j++) {
            const filled = r === 0 ? j < 4 : r < 4 && j < 2;
            cell(j * 23.5, 37 + 23 * lines + r * 23.5, 21.5, filled && id, r + j > 0);
          }
        }
      }
    });
    if (layout === 'rows') {
      for (let i = batch.length; i < size; i++) {
        for (let j = 0; j < 9; j++) cell(3 + j * 20.5, 19 + i * 21, 19);
      }
    }
    pages.append(paper);
  }
  root.replaceChildren(pages);
}
