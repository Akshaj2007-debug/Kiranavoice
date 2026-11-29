/* Simulated-browser test: loads index.html in jsdom with a fake microphone and fake SpeechRecognition. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.join(__dirname, '..');
const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms));

class FakeRecognition {
  constructor() { FakeRecognition.last = this; }
  start() { setTimeout(() => this.onstart && this.onstart(), 0); }
  stop() { setTimeout(() => this.onend && this.onend(), 0); }
  say(text) { this.onresult({ results: [[{ transcript: text }]] }); this.onend(); }
  fail(code) { this.onerror({ error: code }); this.onend(); }
}

function boot({ speech = true } = {}) {
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  html = html.replace(/<link rel="stylesheet" href="css\/styles.css">/, '');
  html = html.replace(/<link href="https:[^>]*>/, '');
  html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, f) => '<script>' + fs.readFileSync(path.join(root, f), 'utf8') + '</script>');
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      if (speech) w.webkitSpeechRecognition = FakeRecognition;
      w.Element.prototype.scrollIntoView = () => {};
      w.AudioContext = class {
        createAnalyser() { return { fftSize: 0, frequencyBinCount: 32, getByteFrequencyData: (a) => a.fill(160) }; }
        createMediaStreamSource() { return { connect() {} }; }
        close() {}
      };
      Object.defineProperty(w.navigator, 'mediaDevices', {
        value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
      });
    },
  });
  return dom.window;
}
const $ = (w, s) => w.document.querySelector(s);

test('landing mic: listening state, live bars, voice command updates the store', async () => {
  const w = boot();
  assert.strictEqual($(w, '#tot').textContent, '₹745');
  $(w, '#demo .mic').click();
  await wait();
  assert.match($(w, '#demo .status').textContent, /Listening/);
  assert.ok($(w, '#demo .mic').classList.contains('on'));
  assert.ok($(w, '#demo .mic-card').classList.contains('live'), 'level meter active');
  assert.match($(w, '#demo .wave i').style.height, /px$/, 'bar height driven by audio');

  FakeRecognition.last.say('Suresh udhaar 185 for oil');
  assert.match($(w, '#demo .status').textContent, /Heard: Suresh udhaar 185 for oil/);
  assert.strictEqual($(w, '#tot').textContent, '₹930');
  assert.match($(w, '#ledger').textContent, /Suresh₹370/);
  assert.match($(w, '#demo .out').textContent, /Credit recorded/);
  assert.ok(!$(w, '#demo .mic').classList.contains('on'), 'mic returns to idle');
  assert.ok(!$(w, '#demo .mic-card').classList.contains('live'), 'meter stopped');
});

test('mic errors show a useful message', async () => {
  const w = boot();
  $(w, '#demo .mic').click(); await wait();
  FakeRecognition.last.fail('not-allowed');
  assert.match($(w, '#demo .status').textContent, /blocked/);
  $(w, '#demo .mic').click(); await wait();
  FakeRecognition.last.fail('no-speech');
  assert.match($(w, '#demo .status').textContent, /No speech detected/);
  $(w, '#demo .mic').click(); await wait();
  FakeRecognition.last.stop(); await wait();
  assert.match($(w, '#demo .status').textContent, /catch anything/);
});

test('tapping the mic while listening stops it', async () => {
  const w = boot();
  $(w, '#demo .mic').click(); await wait();
  $(w, '#demo .mic').click(); await wait();
  assert.ok(!$(w, '#demo .mic').classList.contains('on'));
});

test('browser without speech support falls back to typing', () => {
  const w = boot({ speech: false });
  $(w, '#demo .mic').click();
  assert.match($(w, '#demo .status').textContent, /Chrome, Edge or Safari/);
});

test('enter store, hindi voice, chips, stock buttons, reset, close', async () => {
  const w = boot();
  $(w, '[data-enter]').click();
  assert.ok($(w, '#store').classList.contains('open'));

  $(w, '#lang').value = 'hi-IN';
  $(w, '#dash .mic').click(); await wait();
  assert.strictEqual(FakeRecognition.last.lang, 'hi-IN');
  FakeRecognition.last.say('सुरेश ने 100 का उधार लिया');
  assert.match($(w, '#ledger').textContent, /सुरेश₹100/);

  const chips = [...w.document.querySelectorAll('#dash .chips button')];
  chips[3].click(); // Add 10 butter to stock
  assert.match($(w, '#stock').textContent, /Butter[\s\S]*?11/);
  chips[2].click(); // Sold 3 milk (2 in stock -> 0)
  assert.match($(w, '#stock').textContent, /Milk\s*Low[\s\S]*?0/);

  const plus = $(w, '#stock button[data-i="Sugar"][data-d="1"]');
  plus.click();
  assert.match($(w, '#stock').textContent, /Sugar[\s\S]*?4/);

  $(w, '#reset').click();
  assert.strictEqual($(w, '#tot').textContent, '₹745');
  assert.strictEqual($(w, '#lowc').textContent, '3');

  $(w, '#close').click();
  assert.ok(!$(w, '#store').classList.contains('open'));
});

test('typed command with unknown text shows an error, not a crash', () => {
  const w = boot();
  $(w, '#demo input').value = 'hello';
  $(w, '#demo .go').click();
  assert.ok($(w, '#demo .out').classList.contains('err'));
});

test('menu button toggles the mobile nav', () => {
  const w = boot();
  $(w, '#burger').click();
  assert.ok($(w, '#nav').classList.contains('menu'));
  assert.strictEqual($(w, '#burger').getAttribute('aria-expanded'), 'true');
});
