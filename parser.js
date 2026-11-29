/*
 * KiranaVoice command parser.
 * Turns one spoken or typed sentence into a structured intent.
 * Pure functions with no DOM access, so it can be unit tested in Node.
 * Understands English plus common Hindi / Tamil words (Latin and native script).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.KV = root.KV || {};
    root.KV.parser = api;
  }
})(this, function () {
  'use strict';

  // Intent keywords, matched against the lower-cased sentence.
  const PAY = /paid|pay|return|received|repaid|settle|wapas|jama|gave back|चुकाया|वापस|जमा|भरा|செலுத்த|திருப்ப/;
  const CREDIT = /udhaar|udhar|uthar|owes?|credit|baki|baaki|lent|उधार|उधारी|बाकी|कर्ज|கடன்|பாக்கி/;
  const GAVE = /diy[ae]|दिया|दिए/;
  const SELL = /sold|sell|sale|bech|bika|बेचा|बेचे|बिका|बिके|விற்/;
  const STOCKY = /stock|restock|add|stocked|स्टॉक|जोड़|जोड|आया|आए|சேர்|ஸ்டாக்/;

  // Filler words that are never a customer or an item name.
  const STOP = new Set(
    (
      'add added sold sell sale received got paid pay the a an of for to from stock restock credit ' +
      'udhaar udhar uthar owes owe lent baki baaki returned back ne ka ki ko se ke liye diya diye ' +
      'wapas jama put enter note record new rupees rupee rs rupaye packets packet packs pack kg ' +
      'bags bag pieces units on in and today please ' +
      'ने का की के को से लिए रुपये रुपए रुपया दिया दिए में और है लिया उधार उधारी बाकी स्टॉक जोड़ो जोड़ दो ' +
      'बेचा बेचे वापस जमा पैकेट किलो ' +
      'கடன் பாக்கி ரூபாய் ரூ க்கு இன்று ஸ்டாக் பாக்கெட்'
    ).split(' ')
  );

  /** Convert Devanagari / Tamil digits to ASCII and strip thousands commas. */
  function normalise(text) {
    return text
      .replace(/[\u0966-\u096F]/g, (c) => c.charCodeAt(0) - 0x0966)
      .replace(/[\u0BE6-\u0BEF]/g, (c) => c.charCodeAt(0) - 0x0be6)
      .replace(/(\d),(?=\d{3})/g, '$1');
  }

  /** Letters-only tokens (any script) that are not filler words. */
  function words(text) {
    const tokens = text.match(/[\p{L}\p{M}]+/gu) || [];
    return tokens.filter((w) => !STOP.has(w.toLowerCase()));
  }

  function capitalise(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  /**
   * @returns {{ok:true,type:string,...}|{ok:false,error:string}}
   * types: credit, payment (need name + amount), stock-in, stock-out (need item + qty)
   */
  function parseCommand(input) {
    const text = normalise(String(input || '')).trim();
    const lower = text.toLowerCase();

    const num = lower.match(/\d+(?:\.\d+)?/);
    const amount = num ? Number(num[0]) : 0;
    if (!(amount > 0)) return { ok: false, error: 'no-amount' };

    const isCredit = CREDIT.test(lower);
    const isSell = SELL.test(lower);
    const isPayment = PAY.test(lower) || (GAVE.test(lower) && !isCredit && !isSell);

    if (isPayment || isCredit) {
      const [name] = words(text);
      if (!name) return { ok: false, error: 'no-name' };
      return { ok: true, type: isPayment ? 'payment' : 'credit', name: capitalise(name), amount };
    }

    if (isSell || STOCKY.test(lower)) {
      const at = text.search(/\d/);
      const after = words(text.slice(at));
      const before = words(text.slice(0, at));
      const item = after[0] || before[0];
      if (!item) return { ok: false, error: 'no-item' };
      return { ok: true, type: isSell ? 'stock-out' : 'stock-in', item: capitalise(item), qty: amount };
    }

    return { ok: false, error: 'unknown' };
  }

  return { parseCommand, normalise };
});
