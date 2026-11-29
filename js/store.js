/*
 * KiranaVoice store: demo data, persistence and applying parsed intents.
 * State shape: { cust: {name: balance}, stock: {item: {q, min}}, tx: number }
 * Everything is saved only in this browser (localStorage). No server, no keys.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.KV = root.KV || {};
    root.KV.store = api;
  }
})(this, function () {
  'use strict';

  const KEY = 'kv';

  const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

  const seed = () => ({
    cust: { Ramesh: 320, Meena: 240, Suresh: 185 },
    stock: {
      Milk: { q: 2, min: 5 },
      Butter: { q: 1, min: 4 },
      Sugar: { q: 3, min: 6 },
      Rice: { q: 18, min: 8 },
    },
    tx: 12,
  });

  function load(storage) {
    try {
      const raw = (storage || localStorage).getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.cust && parsed.stock) return parsed;
    } catch (e) {
      /* storage blocked or corrupt: fall back to demo data */
    }
    return seed();
  }

  function save(state, storage) {
    try {
      (storage || localStorage).setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* ignore: the demo still works without persistence */
    }
  }

  /** Apply a parsed intent to the state and describe what happened. */
  function apply(state, intent) {
    state.tx += 1;

    if (intent.type === 'credit') {
      const bal = (state.cust[intent.name] || 0) + intent.amount;
      state.cust[intent.name] = bal;
      return {
        key: 'c:' + intent.name,
        title: 'Credit recorded',
        lines: [intent.name + ' · ' + inr(intent.amount), 'Balance now ' + inr(bal)],
      };
    }

    if (intent.type === 'payment') {
      const old = state.cust[intent.name] || 0;
      const bal = Math.max(0, old - intent.amount);
      state.cust[intent.name] = bal;
      const lines = [intent.name + ' · ' + inr(intent.amount), bal ? 'Balance now ' + inr(bal) : 'All settled'];
      if (!old) lines.push('No earlier udhaar was on record for this name');
      return { key: 'c:' + intent.name, title: 'Payment received', lines };
    }

    const sold = intent.type === 'stock-out';
    const item = (state.stock[intent.item] = state.stock[intent.item] || { q: 0, min: 5 });
    item.q = Math.max(0, item.q + (sold ? -intent.qty : intent.qty));
    return {
      key: 's:' + intent.item,
      title: sold ? 'Sale recorded' : 'Stock added',
      lines: [intent.item + ' · ' + intent.qty, item.q + ' left' + (item.q <= item.min ? ' (running low)' : '')],
    };
  }

  /** Change one item by a fixed step (used by the + / - buttons). */
  function nudge(state, item, delta) {
    const s = state.stock[item];
    if (s) s.q = Math.max(0, s.q + delta);
  }

  function totals(state) {
    return {
      udhaar: Object.values(state.cust).reduce((a, b) => a + b, 0),
      low: Object.values(state.stock).filter((s) => s.q <= s.min).length,
    };
  }

  return { seed, load, save, apply, nudge, totals, inr };
});
