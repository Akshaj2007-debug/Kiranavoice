/*
 * KiranaVoice voice input.
 * Uses the browser Web Speech API for speech to text (no API key needed)
 * and getUserMedia + AnalyserNode to draw live microphone level bars.
 */
(function () {
  'use strict';

  const ERRORS = {
    'not-allowed': 'Microphone is blocked. Allow it in the address bar, or open the page in its own tab.',
    'service-not-allowed': 'Microphone is blocked. Allow it in the address bar, or open the page in its own tab.',
    'no-speech': 'No speech detected. Tap the mic and start talking right away.',
    network: 'Speech recognition needs an internet connection.',
    'audio-capture': 'No microphone found on this device.',
  };

  /**
   * @param {object} o
   * @param {HTMLElement} o.mic      the mic button
   * @param {HTMLElement} o.card     element that gets the on / live classes
   * @param {HTMLElement} o.status   status line
   * @param {HTMLElement[]} o.bars   level bars
   * @param {() => string} o.getLang BCP-47 language for recognition
   * @param {(text: string) => void} o.onResult called with the transcript
   */
  function attach(o) {
    let rec = null;
    let listening = false;
    let meter = null;

    function stopMeter() {
      if (meter) meter.stop();
      meter = null;
      o.card.classList.remove('live');
      o.bars.forEach((b) => (b.style.height = ''));
    }

    async function startMeter() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!listening) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let raf = 0;
        const tick = () => {
          analyser.getByteFrequencyData(data);
          o.bars.forEach((b, i) => {
            b.style.height = 4 + Math.min(28, (data[i + 1] / 255) * 70) + 'px';
          });
          raf = requestAnimationFrame(tick);
        };
        o.card.classList.add('live');
        tick();
        meter = {
          stop() {
            cancelAnimationFrame(raf);
            stream.getTracks().forEach((t) => t.stop());
            ctx.close();
          },
        };
      } catch (e) {
        /* meter is optional: the looping CSS animation stays as a fallback */
      }
    }

    o.mic.onclick = () => {
      if (listening) {
        rec.stop();
        return;
      }
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Recognition) {
        o.status.textContent = 'Voice input needs Chrome, Edge or Safari. You can type instead.';
        return;
      }
      const r = (rec = new Recognition());
      r.lang = o.getLang();
      r.interimResults = false;
      let heard = false;
      let failed = false;

      r.onstart = () => {
        listening = true;
        o.status.textContent = 'Listening… speak now';
        o.mic.classList.add('on');
        o.card.classList.add('on');
        startMeter();
      };
      r.onresult = (ev) => {
        heard = true;
        const text = ev.results[0][0].transcript;
        o.status.textContent = 'Heard: ' + text;
        o.onResult(text);
      };
      r.onerror = (ev) => {
        failed = true;
        o.status.textContent = ERRORS[ev.error] || 'Couldn’t hear that. Tap the mic and try again.';
      };
      r.onend = () => {
        listening = false;
        stopMeter();
        o.mic.classList.remove('on');
        o.card.classList.remove('on');
        if (!heard && !failed) o.status.textContent = 'Didn’t catch anything. Tap the mic to try again.';
      };

      o.status.textContent = 'Starting… tap Allow if your browser asks for the microphone';
      try {
        r.start();
      } catch (e) {
        o.status.textContent = 'Tap the mic to try again.';
      }
    };
  }

  window.KV = window.KV || {};
  window.KV.voice = { attach };
})();
