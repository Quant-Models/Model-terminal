// ============================================================================
// LiveRegion — polite screen-reader announcement channel (ARIA live region)
//
// Components call `announce('Model run complete')` from a11yStore; the
// message is rendered into an aria-live="polite" region so dynamic status
// changes are vocalized without stealing focus.
//
// The keyed <span> (liveStamp) forces a fresh DOM node per announcement so
// identical consecutive messages are still vocalized by screen readers.
// ============================================================================

import React from 'react';
import { useA11yStore } from '../../a11y/a11yStore';

export const LiveRegion: React.FC = () => {
  const message = useA11yStore((s) => s.liveMessage);
  const stamp = useA11yStore((s) => s.liveStamp);
  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only" role="status">
      {message ? (
        <span key={stamp}>{message}</span>
      ) : null}
    </div>
  );
};
