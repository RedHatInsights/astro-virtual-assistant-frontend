import type { MASClient, SessionInteractionEvent } from '@redhat-cloud-services/mas-client';

/**
 * Parses `<widget ref="..." revision="N" />` placeholders out of a finished
 * MAS answer, per widget contract: a placeholder is only recognized on
 * its own line, outside fenced code blocks.
 */
export type AnswerSegment = { kind: 'markdown'; text: string } | { kind: 'widget-ref'; ref: string; revision: number };

const CODE_FENCE = /```[\s\S]*?```/g;
const WIDGET_TAG = /^<widget\s+ref="([^"]+)"\s+revision="(\d+)"\s*\/>$/;

function parseTextSegment(text: string, segments: AnswerSegment[]): void {
  const lines = text.split('\n');
  let buffer: string[] = [];
  const flush = () => {
    const joined = buffer.join('\n');
    if (joined.length > 0) segments.push({ kind: 'markdown', text: joined });
    buffer = [];
  };
  for (const line of lines) {
    const match = WIDGET_TAG.exec(line.trim());
    if (match) {
      flush();
      segments.push({ kind: 'widget-ref', ref: match[1], revision: Number(match[2]) });
    } else {
      buffer.push(line);
    }
  }
  flush();
}

export function parseWidgetRefs(answer: string): AnswerSegment[] {
  const segments: AnswerSegment[] = [];
  let lastIndex = 0;
  for (const match of answer.matchAll(CODE_FENCE)) {
    const index = match.index ?? 0;
    parseTextSegment(answer.slice(lastIndex, index), segments);
    segments.push({ kind: 'markdown', text: match[0] });
    lastIndex = index + match[0].length;
  }
  parseTextSegment(answer.slice(lastIndex), segments);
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
