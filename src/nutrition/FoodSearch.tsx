import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../db/local';
import { getProfile, nutritionEnabled } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Field } from '../ui/Field';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { localDay } from '../water/water';
import { addFood, addManual, isMeal, mealLabel, portion, recentFoods, searchFoods, type Macros } from './nutrition';
import { fmtG, fmtKcal, parseGrams } from './format';
import { parseDecimal } from '../body/body';
import './nutrition.css';

type Pick = { name: string; food_id: string | null; per100: Macros; grams: number };
type ManualText = { name: string; grams: string; kcal: string; protein: string; carbs: string; fat: string };
const EMPTY_MANUAL: ManualText = { name: '', grams: '100', kcal: '', protein: '', carbs: '', fat: '' };

export function FoodSearch() {
  const navigate = useNavigate();
  const { meal: mealParam } = useParams();
  const [params] = useSearchParams();
  const meal = isMeal(mealParam) ? mealParam : 'almoco';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('dia') ?? '') ? params.get('dia')! : localDay();
  const target = `Adicionar ao ${mealLabel(meal)}`;

  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const [query, setQuery] = useState('');
  const recents = useLiveQuery(() => recentFoods(), []);
  const [tab, setTab] = useState<'results' | 'recent' | null>(null);
  const results = useLiveQuery(() => searchFoods(query), [query]);
  const baseSize = useLiveQuery(() => db.foods.count(), []);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [grams, setGrams] = useState('100');
  const [manual, setManual] = useState<ManualText | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = tab ?? (query.trim() === '' && (recents?.length ?? 0) > 0 ? 'recent' : 'results');
  const back = () => navigate('/nutricao');

  if (profile !== undefined && !nutritionEnabled(profile ?? undefined)) {
    return (
      <Screen title="Adicionar alimento">
        <EmptyState icon="food" title="Ative Nutrição" text="A permissão Nutrição está desligada." action={<Button onClick={back}>Voltar</Button>} />
      </Screen>
    );
  }

  function pick(p: Pick) {
    setPicked(p);
    setGrams(String(p.grams).replace('.', ','));
    setError(null);
  }

  async function confirm() {
    const g = parseGrams(grams);
    if (!picked || g === null) return setError('Use de 1 a 5000 g.');
    await addFood({ id: picked.food_id as string, name: picked.name, ...picked.per100 }, g, meal, day);
    back();
  }

  async function saveManual() {
    if (!manual) return;
    const g = parseGrams(manual.grams);
    const num = (t: string) => (t.trim() === '' ? 0 : parseDecimal(t, 0, 50000));
    const v = { kcal: num(manual.kcal), protein_g: num(manual.protein), carbs_g: num(manual.carbs), fat_g: num(manual.fat) };
    if (!manual.name.trim()) return setError('Escreva o nome do alimento.');
    if (g === null) return setError('Porção: use de 1 a 5000 g.');
    if (Object.values(v).some((x) => x === null) || manual.kcal.trim() === '') return setError('Calorias e macros: use números a partir de 0.');
    await addManual({ name: manual.name, grams: g, ...(v as Macros) }, meal, day);
    back();
  }

  const shown = current === 'recent'
    ? (recents ?? []).map((r) => ({ key: `r-${r.name}`, name: r.name, food_id: r.food_id, per100: r as Macros, grams: r.lastGrams }))
    : (results ?? []).map((f) => ({ key: f.id, name: f.name, food_id: f.id, per100: f as Macros, grams: 100 }));
  const preview = picked && parseGrams(grams) !== null ? portion(picked.per100, parseGrams(grams)!) : null;

  return (
    <Screen className="screen--orange food-search">
      <header className="checkin__bar">
        <button type="button" className="checkin__back" aria-label="Voltar" onClick={back}><Icon name="chevron-left" /></button>
        <span className="checkin__title">{mealLabel(meal)}</span>
      </header>

      <label className="food-search__box">
        <Icon name="food" size={20} />
        <input
          type="search" role="searchbox" aria-label="Buscar alimento" placeholder="Buscar alimento: arroz, frango, banana…"
          value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim()) setTab('results'); }} autoFocus
        />
      </label>

      <div className="tabs" role="tablist" aria-label="Lista de alimentos">
        <button type="button" role="tab" aria-selected={current === 'results'} className={current === 'results' ? 'is-on' : ''} onClick={() => setTab('results')}>Resultados</button>
        <button type="button" role="tab" aria-selected={current === 'recent'} className={current === 'recent' ? 'is-on' : ''} onClick={() => setTab('recent')}>Recentes</button>
      </div>

      <div role="tabpanel" className="food-list">
        {shown.length === 0 ? (
          <p className="form-note food-list__empty">
            {current === 'recent'
              ? 'Os alimentos que você registrar aparecem aqui.'
              : query.trim() === ''
                ? 'Digite o nome de um alimento.'
                : baseSize === 0
                  ? 'A base de alimentos ainda não chegou ao aparelho. Conecte-se à internet uma vez, ou crie o alimento manualmente.'
                  : `Nada encontrado para “${query.trim()}”. Crie o alimento manualmente.`}
          </p>
        ) : (
          <ul>
            {shown.map((f) => (
              <li key={f.key}>
                <button type="button" className="food-row" onClick={() => pick(f)}>
                  <span className="food-row__name"><strong>{f.name}</strong><span>{fmtKcal(f.per100.kcal)} kcal · 100 g · P {fmtG(f.per100.protein_g)} · C {fmtG(f.per100.carbs_g)} · G {fmtG(f.per100.fat_g)}</span></span>
                  <span className="food-row__add" aria-hidden="true"><Icon name="plus" size={18} weight="bold" /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button variant="ghost" className="food-search__manual" onClick={() => { setManual({ ...EMPTY_MANUAL, name: query.trim() }); setError(null); }}>
        <Icon name="edit" size={18} /> Criar alimento manualmente
      </Button>
      <p className="form-note food-search__credit">Valores por 100 g da Tabela Brasileira de Composição de Alimentos (TACO 4ª edição, NEPA/UNICAMP, 2011).</p>

      <Sheet open={picked !== null} onClose={() => setPicked(null)} title={picked?.name ?? ''}>
        <div className="stack">
          <Field id="pick-grams" label="Porção (g)" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
          <div className="portion__chips" aria-label="Porções rápidas">
            {[50, 100, 150, 200].map((g) => <button key={g} type="button" className="chip" onClick={() => setGrams(String(g))}>{g} g</button>)}
          </div>
          {preview && (
            <div className="portion__preview">
              <p className="portion__kcal">{fmtKcal(preview.kcal)} kcal</p>
              <p className="form-note">Proteína {fmtG(preview.protein_g)} g · Carboidratos {fmtG(preview.carbs_g)} g · Gorduras {fmtG(preview.fat_g)} g</p>
            </div>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button onClick={() => void confirm()}>{target}</Button>
        </div>
      </Sheet>

      <Sheet open={manual !== null} onClose={() => setManual(null)} title="Criar alimento">
        {manual && (
          <div className="stack">
            <Field id="m-name" label="Nome" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} />
            <Field id="m-grams" label="Porção (g)" inputMode="decimal" value={manual.grams} onChange={(e) => setManual({ ...manual, grams: e.target.value })} />
            <p className="form-note">Valores da porção inteira (como no rótulo).</p>
            <div className="goal-grid">
              <Field id="m-kcal" label="Calorias (kcal)" inputMode="decimal" value={manual.kcal} onChange={(e) => setManual({ ...manual, kcal: e.target.value })} />
              <Field id="m-p" label="Proteína (g)" inputMode="decimal" value={manual.protein} onChange={(e) => setManual({ ...manual, protein: e.target.value })} />
              <Field id="m-c" label="Carboidratos (g)" inputMode="decimal" value={manual.carbs} onChange={(e) => setManual({ ...manual, carbs: e.target.value })} />
              <Field id="m-f" label="Gorduras (g)" inputMode="decimal" value={manual.fat} onChange={(e) => setManual({ ...manual, fat: e.target.value })} />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button onClick={() => void saveManual()}>{target}</Button>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
