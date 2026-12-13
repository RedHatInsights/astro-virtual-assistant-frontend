import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Content } from '@patternfly/react-core';
import { ResponseTiming } from './responseTiming';

export function ResponseDuration({ timing, answer }: { timing: ResponseTiming; answer: string }) {
  const [, render] = useState(0);

  // This effect runs after React commits the final answer, not when the last chunk arrives.
  useLayoutEffect(() => {
    if (timing.outcome && timing.elapsed === undefined) {
      timing.elapsed = Math.max(0, performance.now() - timing.started);
      render((value) => value + 1);
    }
  }, [timing, timing.outcome]);

  useEffect(() => {
    if (timing.outcome) return;
    const interval = window.setInterval(() => render((value) => value + 1), 1000);
    return () => window.clearInterval(interval);
  }, [timing, timing.outcome]);

  const duration = timing.elapsed === undefined ? undefined : (timing.elapsed / 1000).toFixed(1);
  const finalText =
    duration === undefined
      ? ''
      : `${
          timing.outcome === 'completed'
            ? 'Responded in'
            : timing.outcome === 'cancelled'
            ? 'Cancelled after'
            : timing.outcome === 'failed'
            ? 'Failed after'
            : 'Response ended after'
        } ${duration} s`;
  return (
    <>
      <Content component="small" aria-hidden="true">
        {finalText || `Responding · ${Math.floor(Math.max(0, performance.now() - timing.started) / 1000)} s`}
      </Content>
      <span className="pf-v6-screen-reader" aria-live="polite">
        {answer}
      </span>
      <span className="pf-v6-screen-reader" role="status" aria-live="polite">
        {finalText}
      </span>
    </>
  );
}
