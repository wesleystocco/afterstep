import { useState } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { buildMenu, MENU_MAX_KCAL, MENU_MIN_KCAL, type Budget, type Exclude, type Menu } from '../nutrition/menu';
import { MenuOptions, MenuView } from '../nutrition/MenuView';
import { sendMealPlan } from './api';
import '../nutrition/menu.css';

const int = (t: string): number | null => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : null);

/**
 * O professor monta um cardápio de exemplo para o aluno e manda. Ele digita a meta (combinada com o aluno);
 * o app não lê a nutrição do aluno. Mandar conta como atender hoje, como mandar ficha.
 */
export function CoachMenu({ studentId, studentName, onSent }: { studentId: string; studentName: string; onSent: () => void }) {
  const [open, setOpen] = useState(false);
  const [kcal, setKcal] = useState('2000');
  const [protein, setProtein] = useState('');
  const [budget, setBudget] = useState<Budget>('economico');
  const [excludes, setExcludes] = useState<Exclude[]>([]);
  const [note, setNote] = useState('');
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!open) {
    return <Button variant="ghost" onClick={() => setOpen(true)} aria-label={`Montar cardápio para ${studentName}`}>Montar cardápio de exemplo</Button>;
  }

  function build() {
    const k = int(kcal);
    if (k === null || k < MENU_MIN_KCAL || k > MENU_MAX_KCAL) return setError(`Meta: use de ${MENU_MIN_KCAL} a ${MENU_MAX_KCAL} kcal.`);
    const p = protein.trim() === '' ? Math.round((k * 0.2) / 4) : int(protein);
    if (p === null || p < 30 || p > 400) return setError('Proteína: use de 30 a 400 g, ou deixe em branco.');
    setError(null);
    setSent(false);
    setMenu(buildMenu({ kcal: k, protein: p, budget, excludes, seed: Date.now() % 2147483647 }));
  }

  async function send() {
    if (!menu) return;
    const r = await sendMealPlan(studentId, menu, note);
    if (!r.ok) return setError(r.error);
    setSent(true);
    onSent();
  }

  return (
    <div className="coach-menu" aria-label={`Cardápio para ${studentName}`} role="group">
      <div className="goal-grid">
        <Field id={`cm-kcal-${studentId}`} label="Meta do dia (kcal)" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} />
        <Field id={`cm-p-${studentId}`} label="Proteína (g), opcional" inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} />
      </div>
      <MenuOptions budget={budget} excludes={excludes} onBudget={setBudget} onExcludes={setExcludes} />
      <Button onClick={build}>{menu ? 'Montar outro' : 'Montar'}</Button>
      {menu && (
        <>
          <MenuView menu={menu} />
          <Field id={`cm-note-${studentId}`} label="Recado para o aluno (opcional)" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="form-note">É um exemplo para o aluno se inspirar. Plano alimentar e dieta são com o nutricionista.</p>
          <Button onClick={() => void send()}>Enviar cardápio para {studentName}</Button>
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {sent && <p className="form-success" role="status">Cardápio enviado. {studentName} vê em Nutrição e fica com você hoje.</p>}
    </div>
  );
}
