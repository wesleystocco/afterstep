import { animate } from 'motion';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './burst';

/** Número que “rola” até o novo valor (com movimento reduzido, pula direto). */
export function useCountUp(target: number, seconds = 0.7): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (prefersReducedMotion()) {
      from.current = target;
      setValue(target);
      return;
    }
    const controls = animate(from.current, target, {
      duration: seconds,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => { from.current = v; setValue(v); },
    });
    return () => controls.stop();
  }, [target, seconds]);
  return value;
}
