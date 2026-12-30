import type { MASClient, SessionInteractionEvent } from '@redhat-cloud-services/mas-client';

/**
 * Parses `<widget ref="..." revision="N" />` placeholders out of a finished
 * MAS answer, per widget contract: a placeholder is only recognized on
 * its own line, outside fenced code blocks.
 */
export type AnswerSegment = { kind: 'markdown'; text: string } | { kind: 'widget-ref'; ref: string; revision: number };

const CODE_FENCE = /```[\s\S]*?```/g;
const WIDGET_TAG = /^<widget\s+ref="([^"]+)"\s+revision="(\d+)"\s*\/>$/;

/** Start/end offsets of every fenced code block in `answer`. */
function fenceRanges(answer: string): Array<[number, number]> {
  return Array.from(answer.matchAll(CODE_FENCE), (match) => {
    const start = match.index ?? 0;
    return [start, start + match[0].length] as [number, number];
  });
}

function isInsideFence(offset: number, ranges: Array<[number, number]>): boolean {
  return ranges.some(([start, end]) => offset >= start && offset < end);
}

/**
 * A fence only suppresses a widget tag that happens to live inside it (so
 * `<widget ... />` written as a code example isn't treated as a placeholder)
 * — it never forces a split on its own. Splitting the surrounding text at
 * every fence, even absent any widget tag, would render each piece through
 * its own independent Markdown parse, breaking any construct that spans the
 * fence (e.g. a reference-style link whose `[label]: url` definition sits on
 * the far side of a fenced example).
 */
export function parseWidgetRefs(answer: string): AnswerSegment[] {
  const ranges = fenceRanges(answer);
  const segments: AnswerSegment[] = [];
  const lines = answer.split('\n');
  let buffer: string[] = [];
  let offset = 0;
  const flush = () => {
    const joined = buffer.join('\n');
    if (joined.length > 0) segments.push({ kind: 'markdown', text: joined });
    buffer = [];
  };
  for (const line of lines) {
    const lineStart = offset;
    offset += line.length + 1;
    const match = isInsideFence(lineStart, ranges) ? null : WIDGET_TAG.exec(line.trim());
    if (match) {
      flush();
      segments.push({ kind: 'widget-ref', ref: match[1], revision: Number(match[2]) });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return segments;
}

export interface WidgetRef {
  ref: string;
  revision: number;
}

type WidgetRefClient = Pick<MASClient, 'getWidgetsByInstanceId'>;

type CacheEntry = SessionInteractionEvent | 'unavailable';

/**
 * Resolves `<widget ref>` placeholders against `getWidgetsByInstanceId`,
 * caching by ref so repeated renders (and repeated refs across messages)
 * don't refetch. Manager-owned, like `WidgetInteractionController` — survives
 * message rerenders.
 */
export class WidgetRefCache {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Set<string>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly client: WidgetRefClient) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  /** `undefined` while loading, `'unavailable'` if resolved but missing/stale, else the event. */
  get(ref: string, revision: number): SessionInteractionEvent | 'unavailable' | undefined {
    const entry = this.cache.get(ref);
    if (entry === undefined) return undefined;
    if (entry === 'unavailable') return 'unavailable';
    return entry.payload?.revision === revision ? entry : 'unavailable';
  }

  /** Fetches any refs not already cached or in flight, in one batched call. */
  ensure(refs: WidgetRef[]): void {
    const toFetch = Array.from(new Set(refs.map((r) => r.ref).filter((ref) => !this.cache.has(ref) && !this.inflight.has(ref))));
    if (toFetch.length === 0) return;
    toFetch.forEach((ref) => this.inflight.add(ref));

    this.client
      .getWidgetsByInstanceId(toFetch)
      .then((events) => {
        const byRef = new Map(events.map((event) => [event.instance_id, event]));
        toFetch.forEach((ref) => this.cache.set(ref, byRef.get(ref) ?? 'unavailable'));
      })
      .catch(() => {
        toFetch.forEach((ref) => this.cache.set(ref, 'unavailable'));
      })
      .finally(() => {
        toFetch.forEach((ref) => this.inflight.delete(ref));
        this.notify();
      });
  }
}
