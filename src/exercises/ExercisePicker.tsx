import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db/local';
import type { Exercise } from '../db/types';
import { listGroups, searchExercises } from './library';
import './picker.css';

export function ExercisePicker({ onPick, onClose }: { onPick: (e: Exercise) => void; onClose: () => void }) {
  const all = useLiveQuery(() => db.exercises.toArray(), [], [] as Exercise[]);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const results = searchExercises(all, query, group);

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Escolher exercício">
      <div className="picker__bar">
        <input className="field__input" type="search" placeholder="Buscar exercício" value={query}
          onChange={(e) => setQuery(e.target.value)} autoFocus />
        <button type="button" className="picker__close" onClick={onClose}>Fechar</button>
      </div>
      <div className="picker__chips">
        <button type="button" className={`chip ${group === null ? 'chip--on' : ''}`} onClick={() => setGroup(null)}>Todos</button>
        {listGroups(all).map((g) => (
          <button key={g} type="button" className={`chip ${group === g ? 'chip--on' : ''}`} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      <ul className="picker__list">
        {results.map((e) => (
          <li key={e.id}>
            <button type="button" className="picker__item" onClick={() => onPick(e)}>
              <strong>{e.name}</strong>
              <span className="form-note">{[e.muscle_group, e.equipment].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="form-note">Nenhum exercício encontrado.</li>}
      </ul>
    </div>
  );
}
