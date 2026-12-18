import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getProfile, nutritionEnabled } from '../profile/profile';
import { Button } from '../ui/Button';
import { TabPanel, Tabs } from '../ui/Tabs';
import { EmptyState } from '../ui/EmptyState';
import { Field } from '../ui/Field';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { localDay } from '../water/water';
import { sourceNote } from './foodBase';
import { addFood, addManual, commonFoods, isMeal, mealLabel, portion, recentFoods, searchFoods, unitOf, type Macros } from './nutrition';
import { foodInfo, type FoodUnit } from './everydayFoods';
import { fmtG, fmtKcal, parseGrams } from './format';
import { parseDecimal } from '../body/body';
import './nutrition.css';

type Pick = { name: string; food_id: string | null; per100: Macros; grams: number; unit: FoodUnit; portions: Array<{ label: string; amount: number }> };
type ManualText = { name: string; grams: string; kcal: string; protein: string; carbs: string; fat: string; unit: FoodUnit };
const EMPTY_MANUAL: ManualText = { name: '', grams: '100', kcal: '', protein: '', carbs: '', fat: '', unit: 'g' };
const QUICK: Record<FoodUnit, number[]> = { g: [50, 100, 150, 200], ml: [200, 300, 350, 500] };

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
  const common = useLiveQuery(() => commonFoods(), []);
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
    if (!picked || g === null) return setError(`Use de 1 a 5000 ${picked?.unit ?? 'g'}.`);
    await addFood({ id: picked.food_id ?? '', name: picked.name, ...picked.per100, unit: picked.unit }, g, meal, day);
    back();
  }

  async function saveManual() {
    if (!manual) return;
    const g = parseGrams(manual.grams);
    const num = (t: string) => (t.trim() === '' ? 0 : parseDecimal(t, 0, 50000));
    const v = { kcal: num(manual.kcal), protein_g: num(manual.protein), carbs_g: num(manual.carbs), fat_g: num(manual.fat) };
    if (!manual.name.trim()) return setError('Escreva o nome do alimento.');
    if (g === null) return setError(`Porção: use de 1 a 5000 ${manual.unit}.`);
    if (Object.values(v).some((x) => x === null) || manual.kcal.trim() === '') return setError('Calorias e macros: use números a partir de 0.');
    await addManual({ name: manual.name, grams: g, unit: manual.unit, ...(v as Macros) }, meal, day);
    back();
  }

  const shown = current === 'recent'
    ? (recents ?? []).map((r) => ({ key: `r-${r.name}`, name: r.name, food_id: r.food_id, per100: r as Macros, grams: r.lastGrams, unit: r.unit, portions: [], note: null as string | null }))
    : (query.trim() === '' ? common ?? [] : results ?? []).map((f) => {
      const info = foodInfo(f.slug);
      const first = info.portions[0]?.amount;
      return { key: f.id, name: f.name, food_id: f.id, per100: f as Macros, grams: first ?? (unitOf(f) === 'ml' ? 200 : 100), unit: unitOf(f), portions: info.portions, note: sourceNote(f.source) };
    });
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

      <Tabs id="food" label="Lista de alimentos" className="tabs" value={current} onChange={setTab}
        items={[['results', 'Resultados'], ['recent', 'Recentes']] as const} />

      <TabPanel id="food" value={current} className="food-list">
        {shown.length === 0 ? (
          <p className="form-note food-list__empty">
            {current === 'recent'
              ? 'Os alimentos que você registrar aparecem aqui.'
              : query.trim() === ''
                ? 'Digite o nome de um alimento.'
                : `Nada encontrado para “${query.trim()}”. Crie o alimento manualmente.`}
          </p>
        ) : (
          <>
          {current === 'results' && query.trim() === '' && <p className="food-list__title">Mais comuns</p>}
          <ul>
            {shown.map((f) => (
              <li key={f.key}>
                <button type="button" className="food-row" onClick={() => pick(f)}>
                  <span className="food-row__name"><strong>{f.name}</strong><span>{fmtKcal(f.per100.kcal)} kcal · 100 {f.unit} · P {fmtG(f.per100.protein_g)} · C {fmtG(f.per100.carbs_g)} · G {fmtG(f.per100.fat_g)}{f.note && <> · <em className="food-row__source">{f.note}</em></>}</span></span>
                  <span className="food-row__add" aria-hidden="true"><Icon name="plus" size={18} weight="bold" /></span>
                </button>
              </li>
            ))}
          </ul>
          </>
        )}
      </TabPanel>

      <Button variant="ghost" className="food-search__manual" onClick={() => { setManual({ ...EMPTY_MANUAL, name: query.trim() }); setError(null); }}>
        <Icon name="edit" size={18} /> Criar alimento manualmente
      </Button>
      <p className="form-note food-search__credit">
        Valores por 100 g (ou 100 ml). Fontes: TACO 4ª edição (NEPA/UNICAMP, 2011), POF 2008-2009 (IBGE) e USDA FoodData Central,
        com nomes traduzidos para o português. Itens marcados como Estimativa são médias de receita ou de rótulo: confira a embalagem quando puder.
      </p>

      <Sheet open={picked !== null} onClose={() => setPicked(null)} title={picked?.name ?? ''}>
        <div className="stack">
          <Field id="pick-grams" label={`Porção (${picked?.unit ?? 'g'})`} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
          <div className="portion__chips" aria-label="Porções rápidas">
            {picked && (picked.portions.length > 0
              ? picked.portions.map((p) => (
                <button key={p.label} type="button" className={`chip${parseGrams(grams) === p.amount ? ' chip--on' : ''}`} onClick={() => setGrams(String(p.amount))}>
                  {p.label} <span className="chip__sub">{p.amount} {picked.unit}</span>
                </button>
              ))
              : QUICK[picked.unit].map((g) => <button key={g} type="button" className="chip" onClick={() => setGrams(String(g))}>{g} {picked.unit}</button>))}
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
            <div className="unit-switch" role="radiogroup" aria-label="Unidade">
              {(['g', 'ml'] as const).map((u) => (
                <button key={u} type="button" role="radio" aria-checked={manual.unit === u} className={`chip${manual.unit === u ? ' chip--on' : ''}`}
                  onClick={() => setManual({ ...manual, unit: u })}>{u === 'g' ? 'Comida (g)' : 'Bebida (ml)'}</button>
              ))}
            </div>
            <Field id="m-grams" label={`Porção (${manual.unit})`} inputMode="decimal" value={manual.grams} onChange={(e) => setManual({ ...manual, grams: e.target.value })} />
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
