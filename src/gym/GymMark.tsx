import { useState } from 'react';
import type { MyGym } from './gym';
import './gymmark.css';

/** Logo da academia ou a inicial do nome na cor da marca. */
export function GymMark({ gym, size = 56 }: { gym: Pick<MyGym, 'name' | 'logo_url'>; size?: number }) {
  const [broken, setBroken] = useState(false);
  return gym.logo_url && !broken
    ? <img className="gym-mark" src={gym.logo_url} alt="" width={size} height={size} onError={() => setBroken(true)} />
    : <span className="gym-mark gym-mark--initial" style={{ width: size, height: size, fontSize: size * 0.48 }} aria-hidden="true">{gym.name.trim()[0]?.toUpperCase()}</span>;
}
