# clsnx

[![npm version](https://img.shields.io/npm/v/@becks256/clsnx.svg)](https://www.npmjs.com/package/@becks256/clsnx)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

Build a CSS class string from conditional values and remove duplicates in first-seen order. `clsnx` includes TypeScript definitions and has no runtime dependencies.

```js
import clsnx from '@becks256/clsnx';

clsnx('btn btn-primary', { active: true, disabled: false }, ['btn', 'rounded']);
// => 'btn btn-primary active rounded'
```

In the [Node.js benchmarks](#performance), `clsnx` beat `classnames` in **8 of 9 scenarios**, including both tests with changing component styles. Plain `classnames` was faster when nearly every call started with a different class.

## Installation

```bash
npm install @becks256/clsnx
```

## Usage

`clsnx(...values)` returns a string. You can use either the default import above or the named export shown here.

```ts
import { clsnx } from '@becks256/clsnx';

function buttonClass(loading: boolean, disabled: boolean, extra?: string): string {
  return clsnx('btn', loading && 'spinner', { disabled: disabled || loading }, extra);
}

buttonClass(true, false, 'btn rounded'); // => 'btn spinner disabled rounded'
buttonClass(false, false);                // => 'btn'
```

- **Strings** split on whitespace. Each class keeps its first position.
- **Arrays** can contain any supported value, including nested arrays.
- **Objects** contribute the key for `true` and the value itself for strings. Nested objects and arrays follow the same rules recursively. A later `false` leaves earlier classes in place.
- **Numbers, standalone booleans, `null` and `undefined`** are ignored. Calling `clsnx()` returns `''`.

Object keys and string values count as single entries, including any spaces. Pass a space-separated list directly or in an array to deduplicate its individual classes.

```js
clsnx('btn', ['btn   active', ['rounded']]); // => 'btn active rounded'
clsnx('btn', { style: 'btn active' });       // => 'btn btn active'
```

## Switching from `classnames`

These examples show how the same arguments behave with `classnames` 2.5.1 and its optional deduplication entry point.

| Arguments | `clsnx` | `classnames` | `classnames/dedupe` |
|---|---|---|---|
| `'btn', 'btn'` | `'btn'` | `'btn btn'` | `'btn'` |
| `'btn', { active: true }` | `'btn active'` | `'btn active'` | `'btn active'` |
| `{ variant: 'primary' }` | `'primary'` | `'variant'` | `'variant'` |
| `'active', { active: false }` | `'active'` | `'active'` | `''` |
| `'btn', 42` | `'btn'` | `'btn 42'` | `'42 btn'` |

## Performance

On the five original benchmarks, `clsnx` delivered **1.60–2.31× the throughput of `classnames`**. It also handled 1.23× as many calls per second with changing button states and 1.77× as many with changing utility classes.

Results are in **millions of calls per second** on Node.js 24.0.1 with an AMD Ryzen 9 3900X and `classnames` 2.5.1. Higher is faster. The previous build ([`92f0c8c`](https://github.com/becks256/clsnx/commit/92f0c8c2ecbc72b7d20b7c3c9b4afd9fde21e4b2)) ran separately on the same machine with the same benchmark script.

| Scenario | Previous clsnx | clsnx | classnames | classnames/dedupe | clsnx / classnames |
|---|---:|---:|---:|---:|---:|
| Simple strings | 1.86 | **25.82** | 11.18 | 2.16 | 2.31× |
| Mixed types | 1.91 | **14.37** | 8.00 | 1.95 | 1.80× |
| With duplicates | 1.26 | **11.99** | 5.52 | 1.26 | 2.17× |
| Complex nested | 0.80 | **7.19** | 4.49 | 0.88 | 1.60× |
| Heavy duplicates | 0.65 | **9.12** | 4.16 | 0.58 | 2.19× |
| Changing button states | 1.12 | **6.93** | 5.62 | 1.24 | 1.23× |
| Changing utility lists | 0.96 | **15.06** | 8.50 | 0.90 | 1.77× |
| Single string | 4.33 | **33.53** | 28.48 | 4.40 | 1.18× |
| 4,096 distinct triples | 1.88 | 3.22 | **14.17** | 0.49 | 0.23× |

### When the cache helps

A button might always start with `btn` and `btn-primary` while its loading state changes. `clsnx` can reuse the work of splitting, deduplicating and joining those first two classes. It caches up to 512 such prefixes and reads objects and arrays on every call, so changes to their contents take effect immediately.

When each call starts with a new class, such as a unique row ID, the cache rarely helps. In the 4,096-triple test, plain `classnames` handled about 4.4× as many calls per second. The optimization also increased the gzipped JavaScript size from 537 to **1,163 bytes**, compared with 662 bytes for `classnames` and 1,193 bytes for `classnames/dedupe`. These sizes use the unminified entry files and Node's default gzip settings.

### How the benchmarks work

The [benchmark script](benchmarks/performance.js) checks each `clsnx` result against `classnames/dedupe` before timing the built package. Plain `classnames` keeps duplicates in the two duplicate scenarios. The first five cases and the single string repeat fixed inputs. The changing cases cycle through 64 button states and 16 utility lists. The last case cycles through 4,096 triples with distinct first classes.

Separate checks in headless Chromium 145 and Firefox 146 showed the same wins on the five original cases and both changing-input cases. Plain `classnames` was faster in both browsers on the single string and the 4,096 distinct triples.

## Development

Use Node.js 24 to reproduce the Node.js comparison. `npm run benchmark` builds the package first and reports throughput for the current checkout and both `classnames` entry points.

```bash
git clone https://github.com/becks256/clsnx.git
cd clsnx
npm ci
npm run test:run
npm run benchmark
npm run bundle-size
```

Run `npm test` for watch mode. Pull requests are welcome.

## License

[MIT](LICENSE) © Dan Becker
