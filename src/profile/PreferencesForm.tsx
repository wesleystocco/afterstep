import type { Goal, Preferences } from '../db/types';
import { Toggle } from '../ui/Toggle';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from './goals';

/**
 * Objetivo secundário, atividades de que gosta e impacto. Usado no cadastro e no Perfil.
 * Nada aqui é dado de saúde: a pessoa diz o que prefere, não o porquê.
 */
export function PreferencesForm({ goal, value, onChange }: {
  goal: Goal | null;
  value: Preferences;
  onChange: (next: Preferences) => void;
}) {
  const likes = value.likes ?? [];
  const toggleLike = (a: (typeof likes)[number]) =>
    onChange({ ...value, likes: likes.includes(a) ? likes.filter((x) => x !== a) : [...likes, a] });
  return (
    <div className="prefs">
      <span className="field__label">Segundo objetivo <small>(opcional)</small></span>
      <div className="week week--pick" role="radiogroup" aria-label="Segundo objetivo">
        {GOAL_OPTIONS.filter((g) => g.value !== goal).map((g) => {
          const on = value.secondary_goal === g.value;
          return (
            <button key={g.value} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'chip--on' : ''}`}
              onClick={() => onChange({ ...value, secondary_goal: on ? null : g.value })}>{g.title}</button>
          );
        })}
      </div>

      <span className="field__label">Para o aeróbico, do que você gosta?</span>
      <div className="week week--pick" role="group" aria-label="Atividades de que você gosta">
        {ACTIVITY_OPTIONS.map((a) => {
          const on = likes.includes(a.value);
          return (
            <button key={a.value} type="button" aria-pressed={on} className={`chip ${on ? 'chip--on' : ''}`}
              onClick={() => toggleLike(a.value)}>{a.label}</button>
          );
        })}
      </div>
      <p className="form-note prefs__note">A primeira que você tocar vira a principal.</p>

      <div className="prefs__impact">
        <span>Prefiro evitar impacto (saltos e corrida)</span>
        <Toggle label="Prefiro evitar impacto (saltos e corrida)" checked={value.avoid_impact === true}
          onChange={(v) => onChange({ ...value, avoid_impact: v })} />
      </div>
    </div>
  );
}
