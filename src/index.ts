interface ClassArray extends Array<ClassValue> {}
interface ClassObject extends Record<string, ClassValue> {}
type ClassValue = string | number | boolean | undefined | null | ClassArray | ClassObject;

const maxPrefixes = 512;
const branchThreshold = 32;
const maxInputLength = 256;
const maxWords = 64;
const whitespace = /\s/;

// Each cached path represents the strings emitted so far, never the caller's
// objects or arrays. Object keys and string values are literal, even with spaces.
class Prefix {
  readonly input: string;
  readonly literal: boolean;
  result: string;
  words: string[];
  strings: Map<string, Prefix> | undefined = undefined;
  literals: Map<string, Prefix> | undefined = undefined;
  last: Prefix | undefined = undefined;
  previous: Prefix | undefined = undefined;
  pending: string | undefined = undefined;
  seen: Set<string> | undefined = undefined;
  local = false;

  constructor(input = "", literal = false, parent?: Prefix) {
    this.input = input;
    this.literal = literal;
    this.result = parent ? parent.result : "";
    this.words = parent?.words.length ? parent.words.slice() : [];
  }

  add(word: string) {
    if (this.seen) {
      if (this.seen.has(word)) return;
      this.seen.add(word);
    } else {
      if (this.words.includes(word)) return;
      this.words.push(word);
      if (this.words.length === maxWords) this.seen = new Set(this.words);
    }
    this.result = this.words.length === 1 ? word : this.result + " " + word;
  }
}

let root = new Prefix();
let size = 0;

function extend(parent: Prefix, input: string, literal: boolean): Prefix {
  // A cached prefix may be shared by several callers. Once a path leaves
  // the cache we can append to the same private accumulator for the rest of the call.
  const next = parent.local ? parent : new Prefix(input, literal, parent);
  if (!literal && whitespace.test(input)) {
    for (const word of input.split(/\s+/)) {
      if (word) next.add(word);
    }
  } else {
    next.add(input);
  }
  if (next.local) return next;
  if (next.seen || input.length > maxInputLength) {
    next.local = true;
    return next;
  }

  const children = literal ? (parent.literals ??= new Map()) : (parent.strings ??= new Map());
  // At a busy branch, wait for a repeated miss before caching a new path.
  if (children.size >= branchThreshold && parent.pending !== input) {
    parent.pending = input;
    next.local = true;
    return next;
  }
  if (++size > maxPrefixes) {
    root = new Prefix();
    size = 0;
    next.local = true;
    return next;
  }
  children.set(input, next);
  parent.previous = parent.last;
  parent.last = next;
  return next;
}

function append(parent: Prefix, input: string, literal: boolean): Prefix {
  // Most conditional classes either stay the same or toggle between two values.
  const last = parent.last;
  if (last && last.input === input && last.literal === literal) return last;
  const previous = parent.previous;
  if (previous && previous.input === input && previous.literal === literal) return previous;
  const children = literal ? parent.literals : parent.strings;
  const cached = children?.get(input);
  if (!cached) return extend(parent, input, literal);
  parent.previous = last;
  parent.last = cached;
  return cached;
}

function collect(prefix: Prefix, item: ClassArray | ClassObject): Prefix {
  if (Array.isArray(item)) {
    for (let i = 0; i < item.length; i++) {
      const value = item[i];
      if (!value) continue;
      if (typeof value === "string") prefix = append(prefix, value, false);
      else if (typeof value === "object") prefix = collect(prefix, value);
    }
    return prefix;
  }
  for (const key in item) {
    if (!key || !Object.prototype.hasOwnProperty.call(item, key)) continue;
    const value = item[key];
    if (value === true) prefix = append(prefix, key, true);
    else if (typeof value === "string") prefix = append(prefix, value, true);
    else if (value && typeof value === "object") prefix = collect(prefix, value);
  }
  return prefix;
}

export function clsnx(...args: ClassValue[]): string {
  if (args.length === 1) {
    const last = root.last;
    if (last && !last.literal && args[0] === last.input) return last.result;
    const previous = root.previous;
    if (previous && !previous.literal && args[0] === previous.input) return previous.result;
  }

  // Keep the rest parameter local so engines can avoid materializing an array.
  let prefix = root;
  for (let i = 0; i < args.length; i++) {
    const value = args[i];
    if (!value) continue;
    if (typeof value === "string") prefix = append(prefix, value, false);
    else if (typeof value === "object") prefix = collect(prefix, value);
  }
  return prefix.result;
}

export default clsnx;
