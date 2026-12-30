import type { SessionInteractionEvent } from '@redhat-cloud-services/mas-client';
import { WidgetRefCache, parseWidgetRefs } from '../widgetRefs';

describe('parseWidgetRefs', () => {
  it('returns the whole answer as a single markdown segment when there are no tags', () => {
    expect(parseWidgetRefs('Just plain text.\n\nMore text.')).toEqual([{ kind: 'markdown', text: 'Just plain text.\n\nMore text.' }]);
  });

  it('extracts a single widget tag on its own line', () => {
    const answer = 'Before text\n\n<widget ref="abc-123" revision="2" />\n\nAfter text';
    expect(parseWidgetRefs(answer)).toEqual([
      { kind: 'markdown', text: 'Before text\n' },
      { kind: 'widget-ref', ref: 'abc-123', revision: 2 },
      { kind: 'markdown', text: '\nAfter text' },
    ]);
  });

  it('extracts multiple widget tags in order', () => {
    const answer = 'One\n<widget ref="r1" revision="1" />\nTwo\n<widget ref="r2" revision="3" />\nThree';
    expect(parseWidgetRefs(answer)).toEqual([
      { kind: 'markdown', text: 'One' },
      { kind: 'widget-ref', ref: 'r1', revision: 1 },
      { kind: 'markdown', text: 'Two' },
      { kind: 'widget-ref', ref: 'r2', revision: 3 },
      { kind: 'markdown', text: 'Three' },
    ]);
  });

  it('does not treat a widget tag inside a fenced code block as a placeholder, and does not split the surrounding text at the fence', () => {
    const answer = 'Text before\n\n```\n<widget ref="abc-123" revision="2" />\n```\n\nText after';
    // A fence only suppresses a widget-tag match inside it; absent any real tag outside the
    // fence, the whole answer must stay one Markdown document (one segment), not be split into
    // text-before/fence/text-after pieces — splitting would break constructs (e.g. reference-
    // style links) that span the fence, since each segment renders through its own MarkdownContent.
    expect(parseWidgetRefs(answer)).toEqual([{ kind: 'markdown', text: answer }]);
  });

  it('keeps a reference-style link and its definition in the same segment across a fence', () => {
    const answer = '[Guide][g] for details.\n\n```\nexample code\n```\n\n[g]: /guide';
    expect(parseWidgetRefs(answer)).toEqual([{ kind: 'markdown', text: answer }]);
  });

  it('still splits at a real widget tag that sits right after a fence', () => {
    const answer = '```\ncode\n```\n<widget ref="r1" revision="1" />\nAfter';
    expect(parseWidgetRefs(answer)).toEqual([
      { kind: 'markdown', text: '```\ncode\n```' },
      { kind: 'widget-ref', ref: 'r1', revision: 1 },
      { kind: 'markdown', text: 'After' },
    ]);
  });

  it('leaves a malformed/partial tag as literal text', () => {
    const answer = 'Before\n<widget ref="abc-123" />\nAfter';
    const segments = parseWidgetRefs(answer);
    expect(segments.some((segment) => segment.kind === 'widget-ref')).toBe(false);
    expect(segments).toEqual([{ kind: 'markdown', text: answer }]);
  });

  it('keeps trailing text after the last tag', () => {
    const answer = '<widget ref="r1" revision="1" />\nTrailing text';
    expect(parseWidgetRefs(answer)).toEqual([
      { kind: 'widget-ref', ref: 'r1', revision: 1 },
      { kind: 'markdown', text: 'Trailing text' },
    ]);
  });
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('WidgetRefCache', () => {
  const widgetEvent = (instanceId: string, revision = 1): SessionInteractionEvent => ({
    type: 'widget.upserted',
    instance_id: instanceId,
    event_id: `evt-${instanceId}`,
    execution_id: 'exec-1',
    invocation_id: 'inv-1',
    node_uid: 'node-1',
    payload: { type: 'widget', widgetId: instanceId, widget: 'alert', schemaVersion: '1', revision, input: {} },
    interaction: null,
  });

  it('is undefined before resolution and resolves to the matching event', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([widgetEvent('ref-1')]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    expect(cache.get('ref-1', 1)).toBeUndefined();
    cache.ensure([{ ref: 'ref-1', revision: 1 }]);
    await flush();

    expect(getWidgetsByInstanceId).toHaveBeenCalledWith(['ref-1']);
    expect(cache.get('ref-1', 1)).toEqual(widgetEvent('ref-1'));
  });

  it('marks a ref unavailable when the backend does not return it', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    cache.ensure([{ ref: 'missing', revision: 1 }]);
    await flush();

    expect(cache.get('missing', 1)).toBe('unavailable');
  });

  it('marks a ref unavailable when the resolved revision does not match', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([widgetEvent('ref-1', 2)]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    cache.ensure([{ ref: 'ref-1', revision: 1 }]);
    await flush();

    expect(cache.get('ref-1', 1)).toBe('unavailable');
    expect(cache.get('ref-1', 2)).toEqual(widgetEvent('ref-1', 2));
  });

  it('batches multiple refs from one ensure() call into a single request', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([widgetEvent('ref-1'), widgetEvent('ref-2')]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    cache.ensure([
      { ref: 'ref-1', revision: 1 },
      { ref: 'ref-2', revision: 1 },
    ]);
    await flush();

    expect(getWidgetsByInstanceId).toHaveBeenCalledTimes(1);
    expect(getWidgetsByInstanceId).toHaveBeenCalledWith(['ref-1', 'ref-2']);
  });

  it('does not refetch a ref that is already in flight', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([widgetEvent('ref-1')]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    cache.ensure([{ ref: 'ref-1', revision: 1 }]);
    cache.ensure([{ ref: 'ref-1', revision: 1 }]);
    await flush();

    expect(getWidgetsByInstanceId).toHaveBeenCalledTimes(1);
  });

  it('does not refetch a ref already resolved as unavailable', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });

    cache.ensure([{ ref: 'missing', revision: 1 }]);
    await flush();
    cache.ensure([{ ref: 'missing', revision: 1 }]);

    expect(getWidgetsByInstanceId).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers once a batch resolves', async () => {
    const getWidgetsByInstanceId = jest.fn().mockResolvedValue([widgetEvent('ref-1')]);
    const cache = new WidgetRefCache({ getWidgetsByInstanceId });
    const listener = jest.fn();
    cache.subscribe(listener);

    cache.ensure([{ ref: 'ref-1', revision: 1 }]);
    await flush();

    expect(listener).toHaveBeenCalled();
  });
});
