const test = require('node:test');
const assert = require('node:assert');
const { parseCommand } = require('../js/parser.js');
const store = require('../js/store.js');

const cases = [
  ['Suresh udhaar 185 for oil', { type: 'credit', name: 'Suresh', amount: 185 }],
  ['Suresh owes ₹185 for oil', { type: 'credit', name: 'Suresh', amount: 185 }],
  ['Ramesh udhaar 90 for rice', { type: 'credit', name: 'Ramesh', amount: 90 }],
  ['Meena paid 100', { type: 'payment', name: 'Meena', amount: 100 }],
  ['Received ₹150 from Suresh', { type: 'payment', name: 'Suresh', amount: 150 }],
  ['Ramesh ne 200 diya', { type: 'payment', name: 'Ramesh', amount: 200 }],
  ['Ramesh ko 200 udhaar diya', { type: 'credit', name: 'Ramesh', amount: 200 }],
  ['Meena wapas 50', { type: 'payment', name: 'Meena', amount: 50 }],
  ['Add 12 milk packets to stock', { type: 'stock-in', item: 'Milk', qty: 12 }],
  ['Add 10 butter to stock', { type: 'stock-in', item: 'Butter', qty: 10 }],
  ['Sold 4 sugar', { type: 'stock-out', item: 'Sugar', qty: 4 }],
  ['sugar 4 sold', { type: 'stock-out', item: 'Sugar', qty: 4 }],
  ['सुरेश ने 185 का उधार लिया', { type: 'credit', name: 'सुरेश', amount: 185 }],
  ['मीना ने १०० चुकाया', { type: 'payment', name: 'मीना', amount: 100 }],
  ['स्टॉक में 5 दूध जोड़ो', { type: 'stock-in', item: 'दूध', qty: 5 }],
  ['Kumar udhaar 1,200', { type: 'credit', name: 'Kumar', amount: 1200 }],
];

for (const [text, want] of cases) {
  test('parses: ' + text, () => {
    const got = parseCommand(text);
    assert.strictEqual(got.ok, true, JSON.stringify(got));
    for (const k of Object.keys(want)) assert.strictEqual(got[k], want[k], k + ' in ' + JSON.stringify(got));
  });
}

test('errors are specific', () => {
  assert.strictEqual(parseCommand('hello there').error, 'no-amount');
  assert.strictEqual(parseCommand('udhaar 50').error, 'no-name');
  assert.strictEqual(parseCommand('sold 3').error, 'no-item');
  assert.strictEqual(parseCommand('milk 5').error, 'unknown');
  assert.strictEqual(parseCommand('').error, 'no-amount');
});

test('store applies credit, payment and stock', () => {
  const s = store.seed();
  store.apply(s, parseCommand('Suresh udhaar 100'));
  assert.strictEqual(s.cust.Suresh, 285);
  store.apply(s, parseCommand('Suresh paid 300'));
  assert.strictEqual(s.cust.Suresh, 0); // never negative
  store.apply(s, parseCommand('Add 10 milk to stock'));
  assert.strictEqual(s.stock.Milk.q, 12);
  store.apply(s, parseCommand('Sold 50 milk'));
  assert.strictEqual(s.stock.Milk.q, 0); // never negative
  assert.strictEqual(s.tx, 16);
  assert.deepStrictEqual(store.totals(s).low >= 1, true);
});
