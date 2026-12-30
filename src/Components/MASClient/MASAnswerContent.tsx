import React, { useEffect, useMemo, useReducer } from 'react';
import { MarkdownContent } from '@patternfly/chatbot';
import { MASWidgetLoader, WidgetErrorBoundary, toStoredWidgetInstance } from './MASWidgets';
import { WidgetRefCache, parseWidgetRefs } from './widgetRefs';

/**
 * Renders a finished MAS answer, resolving any `<widget ref="..." revision="N" />`
 * placeholders in place via `widgetRefs` instead of relying on mid-run widget
 * state (see WidgetsRefREADME.md). Only meant for a completed answer — the
 * streaming answer keeps rendering through PF's normal markdown `content` prop.
 */
function MASAnswerContent({ answer, widgetRefs, sessionId }: { answer: string; widgetRefs?: WidgetRefCache; sessionId?: string }) {
  const segments = useMemo(() => parseWidgetRefs(answer), [answer]);
  const [, update] = useReducer((value: number) => value + 1, 0);

  useEffect(() => widgetRefs?.subscribe(update), [widgetRefs]);

  useEffect(() => {
    const refs = segments.flatMap((segment) => (segment.kind === 'widget-ref' ? [{ ref: segment.ref, revision: segment.revision }] : []));
    widgetRefs?.ensure(refs);
  }, [segments, widgetRefs]);

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === 'markdown') {
          return <MarkdownContent key={index} content={segment.text} />;
        }

        const resolved = widgetRefs?.get(segment.ref, segment.revision);
        if (resolved === undefined) return null;

        const widget = resolved === 'unavailable' ? undefined : toStoredWidgetInstance(resolved);
        if (!widget) {
          return (
            <span key={index} role="alert">
              Widget unavailable
            </span>
          );
        }

        return (
          <WidgetErrorBoundary key={index} revision={widget.revision}>
            <MASWidgetLoader widget={widget} sessionId={sessionId} />
          </WidgetErrorBoundary>
        );
      })}
    </>
  );
}

export default MASAnswerContent;
