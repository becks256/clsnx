const assert = require('node:assert/strict');
const { cpus } = require('node:os');
const Benchmark = require('benchmark');
const classNames = require('classnames');
const classNamesDedupe = require('classnames/dedupe');
const { clsnx } = require('..');

const scenarios = [
  ['Simple strings', [['foo', 'bar', 'baz']]],
  ['Mixed types', [['foo', { bar: true, qux: false }, ['baz'], null, undefined]]],
  ['With duplicates', [[
    'btn', 'btn-primary', 'btn',
    { 'btn-large': true, 'btn-primary': true },
    ['btn', 'active']
  ]]],
  ['Complex nested', [[
    'base-class',
    { 'state-active': true, 'state-disabled': false, 'theme-dark': true },
    [
      'utility-class',
      { 'responsive-sm': true, 'responsive-md': false },
      ['nested-array', 'deep-nested']
    ],
    null, undefined, 'final-class'
  ]]],
  ['Heavy duplicates', [[
    'btn btn-primary',
    'btn btn-large',
    { btn: true, 'btn-primary': true, 'btn-large': true },
    ['btn', 'btn-primary', 'btn-large'],
    'btn btn-primary btn-large btn-primary',
    { btn: true }
  ]]],
  // Prepare varying inputs outside the timed section for all three libraries.
  ['Changing button states', Array.from({ length: 64 }, (_, i) => [
    'button',
    i & 1 ? 'primary' : 'secondary',
    { disabled: !!(i & 2), active: !!(i & 4), loading: !!(i & 8) },
    [i & 16 ? 'small' : 'large', !!(i & 32) && 'rounded']
  ])],
  ['Changing utility lists', Array.from({ length: 16 }, (_, i) => [
    'flex items-center',
    i & 1 ? 'gap-1 px-2' : 'gap-2 px-4',
    i & 2 ? 'text-sm' : 'text-lg',
    { 'font-bold': !!(i & 4), underline: !!(i & 8) }
  ])],
  ['Single string', [['button']]],
  ['4,096 distinct triples', Array.from({ length: 4096 }, (_, i) => [
    `row-${i}`, `item-${i * 3}`, `state-${i % 8}`
  ])]
];

console.log(`Node ${process.version}, ${cpus()[0].model}, classnames ${require('classnames/package.json').version}`);
let checksum = 0;

function measure(fn, inputs) {
  let index = 0;
  return () => {
    const output = fn(...inputs[index]);
    if (++index === inputs.length) index = 0;
    checksum = (checksum + output.length) | 0;
  };
}

for (const [name, inputs] of scenarios) {
  // These fixtures use the shared string/boolean subset of both dedupe APIs.
  let duplicates = false;
  for (const args of inputs) {
    const expected = classNamesDedupe(...args);
    assert.equal(clsnx(...args), expected, name);
    if (classNames(...args) !== expected) duplicates = true;
  }
  console.log(`\n${name}${duplicates ? ' (classnames keeps duplicates)' : ''}`);
  const options = { maxTime: 1.5, minSamples: 15 };
  const suite = new Benchmark.Suite()
    .add('clsnx', measure(clsnx, inputs), options)
    .add('classnames', measure(classNames, inputs), options)
    .add('classnames/dedupe', measure(classNamesDedupe, inputs), options)
    .on('error', event => { throw event.target.error; })
    .on('cycle', event => console.log(`  ${event.target}`))
    .run();
  console.log(`  clsnx / classnames throughput: ${(suite[0].hz / suite[1].hz).toFixed(2)}x`);
}
console.log(`\nOutput length checksum: ${checksum}`);
