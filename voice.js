'use strict';

{
  const dialog = document.querySelector('#voice-dialog');
  const start = document.querySelector('#start-voice');
  const status = document.querySelector('#voice-status');
  const alternatives = document.querySelector('#voice-alternatives');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const fallback = '也可以用键盘上的麦克风，或直接输入拼音。';
  const errors = {
    'not-allowed': '没有麦克风权限，请检查浏览器设置。',
    'service-not-allowed': '浏览器未允许使用语音识别服务。',
    'audio-capture': '无法使用麦克风，请检查设备。',
    'no-speech': '没有听清，请再说一次。',
    'language-not-supported': '当前浏览器不支持普通话识别。',
    network: '语音识别服务连接失败，请检查网络。',
    aborted: '语音识别已取消。'
  };
  let active;
  let timer;

  function stop() {
    const recognition = active;
    // 先使回调失效，避免 abort 同步触发错误或上一次识别的结果迟到。
    active = null;
    clearTimeout(timer);
    start.disabled = !Recognition;
    try {
      recognition?.abort();
    } catch {
      // 部分浏览器在识别已结束时不允许再次终止。
    }
  }

  function reset() {
    stop();
    alternatives.replaceChildren();
    status.textContent = Recognition ? '点击开始后，说出一个词或短句。' : '此浏览器不支持语音识别。' + fallback;
  }

  document.querySelector('#voice-button').addEventListener('click', () => {
    reset();
    dialog.showModal();
  });
  document.querySelector('#close-voice').addEventListener('click', () => {
    reset();
    dialog.close();
  });
  document.querySelector('#voice-keyboard').addEventListener('click', () => {
    reset();
    dialog.close();
    input.focus();
    input.select();
  });
  window.addEventListener('pagehide', reset);
  dialog.addEventListener('cancel', reset);
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });

  start.addEventListener('click', () => {
    if (!Recognition || active || !dialog.open) return;
    alternatives.replaceChildren();
    let recognition;
    function finish(message) {
      if (active !== recognition || !dialog.open) return false;
      stop();
      status.textContent = message;
      return true;
    }

    try {
      recognition = new Recognition();
      active = recognition;
      start.disabled = true;
      status.textContent = '请说普通话，例如“美丽的校园”。';
      recognition.lang = 'zh-CN';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 3;
      recognition.onerror = event => finish((errors[event.error] || '识别失败，请重试。') + fallback);
      recognition.onend = recognition.onnomatch = () => finish('没有听清，请再说一次。' + fallback);
      recognition.onresult = event => {
        const result = event.results?.[event.resultIndex ?? 0];
        if (result?.isFinal === false || !finish('点选听到的词，再挑要查的字。')) return;
        const phrases = new Set();
        for (const option of Array.from(result || [])) {
          const chars = option.transcript?.match(/\p{Script=Han}/gu) || [];
          if (chars.length && chars.length <= 24) phrases.add(chars.join(''));
          if (phrases.size === 3) break;
        }
        if (!phrases.size) status.textContent = '请说包含 1～24 个汉字的词或短句。' + fallback;
        for (const phrase of phrases) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = phrase;
          button.addEventListener('click', () => {
            if (!dialog.open || !alternatives.contains(button)) return;
            dialog.close();
            useVoicePhrase(phrase);
          });
          alternatives.append(button);
        }
      };
      timer = setTimeout(() => finish('等待语音识别超时，请重试。' + fallback), 15000);
      recognition.start();
    } catch (error) {
      stop();
      status.textContent = (error.name === 'NotAllowedError' ? errors['not-allowed'] : '无法启动语音识别。') + fallback;
    }
  });
}
