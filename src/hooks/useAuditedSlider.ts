import { useCallback, useRef } from 'react';
import { useAuditStore } from '../compliance/auditStore';

export function useAuditedSlider(modelId: string) {
  const sessionId = useRef(crypto.randomUUID().slice(0, 12));
  const prevValues = useRef<Record<string, number>>({});

  const wrapOnChange = useCallback(
    (paramName: string, onChange: (v: number) => void) => {
      return (newValue: number) => {
        const prev = prevValues.current[paramName];
        if (prev !== undefined && prev !== newValue) {
          useAuditStore.getState().addEntry({
            userId: 'LOCAL',
            modelId,
            action: 'PARAM_CHANGE',
            severity: 'INFO',
            delta: { [paramName]: { from: prev, to: newValue } },
            sessionId: sessionId.current,
          });
        }
        prevValues.current[paramName] = newValue;
        onChange(newValue);
      };
    },
    [modelId]
  );

  const initPrev = useCallback(
    (paramName: string, value: number) => {
      if (prevValues.current[paramName] === undefined) {
        prevValues.current[paramName] = value;
      }
    },
    []
  );

  return { wrapOnChange, initPrev, sessionId: sessionId.current };
}
