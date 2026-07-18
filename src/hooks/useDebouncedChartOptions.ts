import { useState, useRef, useEffect } from 'react';

interface UseDebouncedChartOptions {
 computeOption: () => any;
 deps: any[];
 debounceMs?: number;
}

export function useDebouncedChartOptions({
 computeOption,
 deps,
 debounceMs = 300,
}: UseDebouncedChartOptions) {
 const [chartOption, setChartOption] = useState<any>(null);
 const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const lastOptionRef = useRef<any>(null);

 useEffect(() => {
  if (timeoutRef.current) clearTimeout(timeoutRef.current);

  timeoutRef.current = setTimeout(() => {
   const newOption = computeOption();
   const serialized = JSON.stringify(newOption);
   if (serialized !== JSON.stringify(lastOptionRef.current)) {
    lastOptionRef.current = newOption;
    setChartOption(newOption);
   }
  }, debounceMs);

  return () => {
   if (timeoutRef.current) clearTimeout(timeoutRef.current);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, deps);

 return chartOption;
}
