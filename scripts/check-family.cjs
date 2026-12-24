// 用独立浏览器上下文检查家长常用流程。语音和打印都由测试模拟。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 670 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'SpeechRecognition', { value: class {
        start() { window.voice = this; }
        abort() { this.aborted = true; }
      } });
      window.print = () => {
        window.dispatchEvent(new Event('beforeprint'));
        window.printed = document.querySelector('#print-pages').textContent;
        window.dispatchEvent(new Event('afterprint'));
      };
    });
    const click = selector => page.locator(selector).click();
    const ready = () => page.waitForSelector('#print-button:enabled');
    const enter = async value => {
      await page.fill('#character-input', value);
      await page.press('#character-input', 'Enter');
    };
    const text = selector => page.locator(selector).innerText();
    const review = async () => {
      await click('#review-button');
      await click('#review-start');
      await ready();
    };

    await page.goto(process.argv[2] || 'http://127.0.0.1:8000/');
    await ready();
    await click('#character-form .open-courses');
    assert.match(await text('#course-list button:first-of-type strong'), /天地人/);
    await page.selectOption('#grade', '2');
    await page.fill('#course-query', '第1课');
    await click('#course-list button');
    await ready();
    await click('#course-kind [data-kind=read]');
    await ready();
    await click('#next-course');
    await ready();
    assert.match(await text('#page-title'), /我是什么/);
    assert.equal(await text('#paper-summary'), '认读卡 · 17 字 · A4 1 页');
    await click('#characters button:last-child');
    await click('#print-button');
    await click('#print-current');
    await click('#print-layout [value=detail]');
    assert.equal(await text('#print-summary'), '1 字 · A4 1 页');
    assert(await page.evaluate(() => document.querySelector('#print-dialog').scrollWidth <= document.querySelector('#print-dialog').clientWidth));
    await click('#print-confirm');
    assert.match(await page.evaluate(() => window.printed), /管guǎn/);

    await page.reload();
    await click('#character-form .open-courses');
    await page.waitForSelector('#course-list strong');
    assert.equal(await page.inputValue('#grade'), '2');
    await click('#close-courses');
    await click('#resume-course');
    await ready();
    assert.equal(await text('#paper-summary'), '认读卡 · 17 字 · A4 1 页');
    await click('#course-kind [data-kind=write]');
    await ready();
    assert.equal(await text('#paper-summary'), '每字一行 · 8 字 · A4 1 页');
    await click('#manual-mode');
    await ready();

    await click('#voice-button');
    assert(await page.evaluate(() => !window.voice));
    await click('#start-voice');
    await page.evaluate(() => window.voice.onresult({ results: [[{ transcript: '银行' }]] }));
    assert.equal(await page.inputValue('#character-input'), '');
    await click('#voice-alternatives button');
    await ready();
    await click('#next-char');
    assert.equal(await text('.edit-pinyin span'), 'háng');
    await click('.save-char');
    await enter('行走');
    await ready();
    await click('.save-char');
    await review();
    assert.deepEqual(await page.locator('#characters small').allTextContents(), ['xíng', 'háng']);
    await click('#print-button');
    assert.deepEqual(await page.locator('#print-chars small').allTextContents(), ['xíng', 'háng']);
    await click('#close-print');
    await click('#back-practice');
    await ready();

    await enter('山');
    await ready();
    await page.fill('#character-input', '水');
    await review();
    await click('#back-practice');
    await page.waitForSelector('.active h2');
    assert.equal(await page.inputValue('#character-input'), '水');
    assert(await page.isDisabled('#print-button'));
    assert.match(await page.evaluate(() => { window.print(); return window.printed; }), /请先查字/);
    await enter('yi4');
    await page.locator('#matches button').filter({ hasText: '意' }).first().click();
    await ready();
    assert.equal(await text('.edit-pinyin span'), 'yì');

    await enter('春、夏 秋冬 风雨');
    await ready();
    assert.equal(await page.locator('#characters button').count(), 6);
    await enter('山'.repeat(24));
    await ready();
    assert.equal(await text('#paper-summary'), '每字一行 · 24 字 · A4 2 页');
    await enter('山'.repeat(25));
    assert.match(await text('#status'), /最多 24/);
    assert(await page.isDisabled('#print-button'));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).sort()), ['zitie.lastCourse', 'zitie.review']);
    assert.deepEqual(errors, []);
    console.log('通过选课、翻课、续练、打印、模拟说词、拼音、复习和草稿保护检查');
  } finally {
    await browser.close();
  }
}
check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
