// Tradução por dicionário das descrições do USDA SR Legacy para o estilo da TACO ("Feijão, vermelho, cozido").
// Só entra o item em que toda palavra tem tradução; o resto fica de fora (melhor faltar do que aparecer em inglês).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PHRASES, WORDS } from './usda-dict.mjs';

// Categorias do SR Legacy que ficam de fora: comida de bebê, cortes americanos de boi, porco, cordeiro e caça,
// fast food de rede, comidas indígenas dos EUA, restaurantes, produtos de marca e materiais de controle.
const SKIP_CATEGORY = new Set(['3', '10', '13', '17', '21', '24', '25', '26', '27']);
const SKIP_TEXT = /usda|industrial|restaurant|infant|babyfood|school|military|commodity|institutional|vitasoy|archway|nabisco|pillsbury|kraft|oscar mayer|pepperidge|glutino|udi's|martha white|nasoya|azumaya|weston|keebler|mcdonald|olestra|formulated bar|meal replacement|\bbear\b|\bseal\b|whale|walrus|caribou|moose|beaver|muskrat|opossum|raccoon|squirrel|ostrich|\bemu\b|turtle|frog legs|alaska native|shake n bake/i;
const BRAND = /[A-Z]{3,}|®|™/;

function dictionary() {
  const words = new Map();
  for (const line of WORDS.split('\n')) {
    for (const entry of line.split('|')) {
      const t = entry.trim();
      if (!t) continue;
      const at = t.indexOf('=');
      if (at === -1) throw new Error('entrada sem "=": ' + t);
      words.set(t.slice(0, at).trim(), parse(t.slice(at + 1).trim()));
    }
  }
  const phrases = new Map();
  for (const line of PHRASES.split('\n')) {
    for (const entry of line.split('|')) {
      const t = entry.trim();
      if (!t) continue;
      const at = t.indexOf('=');
      if (at === -1) throw new Error('frase sem "=": ' + t);
      const pt = t.slice(at + 1).trim();
      phrases.set(t.slice(0, at).trim(), pt === '-' ? '' : pt);
    }
  }
  return { words, phrases };
}

/** m/f: substantivo; ~: adjetivo que flexiona (o→a); a/b: adjetivo com as duas formas; !: palavra de ligação; -: some. */
function parse(rest) {
  if (rest === '-') return { kind: 'drop' };
  if (rest.endsWith('!')) return { kind: 'func', pt: rest.slice(0, -1) };
  if (rest.endsWith(':m') || rest.endsWith(':f')) return { kind: 'noun', pt: rest.slice(0, -2), g: rest.slice(-1) };
  if (rest.endsWith('~')) { const m = rest.slice(0, -1); return { kind: 'adj', m, f: m.replace(/o$/, 'a').replace(/ês$/, 'esa').replace(/or$/, 'ora') }; }
  if (rest.includes('/')) { const [m, f] = rest.split('/'); return { kind: 'adj', m, f }; }
  return { kind: 'adj', m: rest, f: rest };
}

const { words: WORD, phrases: PHRASE } = dictionary();
const NUMBER = /^[\d.,/%-]+$/;
export const missing = new Map();

function lookup(w) {
  if (NUMBER.test(w)) return { kind: 'adj', m: w, f: w };
  const proof = /^proof(\d+)$/.exec(w);
  if (proof) { const t = `${Number(proof[1]) / 2}% de álcool`; return { kind: 'adj', m: t, f: t }; }
  const vit = /^vitamin([abcdek])$/.exec(w);
  if (vit) return { kind: 'noun', pt: `vitamina ${vit[1].toUpperCase()}`, g: 'f' };
  const hit = WORD.get(w)
    ?? (w.endsWith('ies') ? WORD.get(w.slice(0, -3) + 'y') : undefined)
    ?? (w.endsWith('es') ? WORD.get(w.slice(0, -2)) : undefined)
    ?? (w.endsWith('s') ? WORD.get(w.slice(0, -1)) : undefined);
  if (hit) return hit;
  missing.set(w, (missing.get(w) ?? 0) + 1);
  return undefined;
}

/** Sintagma sem palavras de ligação: o último substantivo é o núcleo; o que vem antes vira "de X" ou adjetivo. */
function noun(tokens, itemGender) {
  const parts = tokens.map(lookup);
  if (parts.some((p) => !p)) return null;
  const kept = parts.filter((p) => p.kind !== 'drop');
  if (kept.length === 0) return { text: '', g: null };
  let headAt = -1;
  for (let i = kept.length - 1; i >= 0; i--) if (kept[i].kind === 'noun') { headAt = i; break; }
  if (headAt === -1) {
    const g = itemGender ?? 'm';
    return { text: kept.map((p) => (p.kind === 'adj' ? p[g] : p.pt)).join(' '), g: null };
  }
  const head = kept[headAt];
  const out = [head.pt];
  for (let i = headAt - 1; i >= 0; i--) {
    const p = kept[i];
    out.push(p.kind === 'noun' ? `de ${p.pt}` : p.kind === 'adj' ? p[head.g] : p.pt);
  }
  // Adjetivos depois do núcleo ("chicken, meat only") seguem na ordem.
  for (let i = headAt + 1; i < kept.length; i++) out.push(kept[i].kind === 'adj' ? kept[i][head.g] : kept[i].pt);
  return { text: out.join(' '), g: head.g };
}

/** Um trecho entre vírgulas. Partes ligadas por with, and, in... são traduzidas uma a uma. */
function segment(seg, itemGender) {
  const phrase = PHRASE.get(seg);
  if (phrase !== undefined) return { text: phrase, g: null };
  // Palavras com hífen sem tradução própria viram palavras separadas ("ready-to-eat" já é frase; "oil-roasted" vira "oil roasted").
  const tokens = seg.split(/\s+/).filter(Boolean).flatMap((t) => (WORD.has(t) || PHRASE.has(t) ? [t] : t.split('-').filter(Boolean)));
  const out = [];
  let buf = [];
  let g = null;
  const flush = () => {
    if (buf.length === 0) return true;
    const sub = PHRASE.get(buf.join(' '));
    const r = sub !== undefined ? { text: sub, g: null } : noun(buf, itemGender ?? g);
    if (!r) return false;
    if (r.text) out.push(r.text);
    g = g ?? r.g;
    buf = [];
    return true;
  };
  for (const t of tokens) {
    const ph = PHRASE.get(t);
    if (ph !== undefined) { if (!flush()) return null; if (ph) out.push(ph); continue; }
    const w = lookup(t);
    if (!w) return null;
    if (w.kind === 'func') { if (!flush()) return null; if (w.pt) out.push(w.pt); } else buf.push(t);
  }
  if (!flush()) return null;
  return { text: out.join(' ').replace(/\s+/g, ' ').trim(), g };
}

export function translate(description, category = '') {
  let clean = description.toLowerCase()
    .replace(/\b(\d+) proof\b/g, 'proof$1')
    .replace(/\bfrom whole\b/g, 'whole')
    .replace(/\bvitamins? ([abcdek])\b/g, 'vitamin$1')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/'s\b/g, '')
    .replace(/["']/g, '')
    .replace(/\s+/g, ' ');
  for (const [re, to] of REORDER) clean = clean.replace(re, to);
  let segs = clean.split(/[,;]\s*/).map((s) => s.trim()).filter(Boolean);
  // O USDA agrupa por categoria ("Nuts, almonds"); no app o nome começa pelo alimento.
  if (segs.length > 1 && CATEGORY_PREFIX.has(segs[0])) segs = segs.slice(1);
  const done = [];
  let itemGender = null;
  for (const s of segs) {
    const r = segment(s, itemGender);
    if (!r) return null;
    if (itemGender === null && r.g) itemGender = r.g;
    if (itemGender === null && done.length === 0 && r.text) itemGender = genderOf(r.text);
    const text = done.length > 0 && itemGender === 'f' ? feminine(r.text) : r.text;
    if (text && !done.includes(text)) done.push(text);
  }
  if (done.length === 0) return null;
  let name = done.join(', ').replace(/\s+,/g, ',').replace(/\bde de\b/g, 'de').replace(/\bcom com\b/g, 'com');
  if (PLANT.has(category)) name = name.replace(/\bpele\b/g, 'casca');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const CATEGORY_PREFIX = new Set(['nuts', 'spices', 'beverages', 'snacks', 'fish', 'mollusks', 'crustaceans', 'seeds', 'candies', 'alcoholic beverage', 'alcoholic beverages']);
// Frutas, hortaliças, castanhas e leguminosas: "skin" é casca, não pele.
const PLANT = new Set(['9', '11', '12', '16']);
const REORDER = [
  [/^beans, (snap|pinto|navy|kidney|black turtle|black|white|pink|adzuki|yellow|baked|refried|mung|great northern|small white|cranberry|french|lima)\b/, '$1 beans'],
  [/^peppers, (hot chili|chili)\b/, 'chili peppers'], [/^peppers, sweet\b/, 'sweet peppers'], [/^peppers, (jalapeno|serrano|hungarian|banana|pasilla|ancho)\b/, 'chili peppers, $1'],
  [/^cheese, (cream|cottage|ricotta|mozzarella|parmesan|provolone|cheddar|swiss|feta|brie|gouda|blue|romano)\b/, '$1 cheese'],
  [/^squash, winter\b/, 'winter squash'], [/^squash, summer\b/, 'summer squash'], [/^cake, pound\b/, 'pound cake'], [/^cake, sponge\b/, 'sponge cake'],
];
const FEM_WORD = /^(\S*?)(ado|ido|ito|oso|eiro|cido|ento|ano|ico)\b/;
/** Concorda o primeiro adjetivo de um trecho fixo ("cozido com casca") com um alimento feminino. */
function feminine(text) {
  if (/^(de|com|sem|em|para|só|pronto|baixo|mais|menos|receita|tipo|sabor|mistura|preparado com|levemente)\b/.test(text) && !/^(pronto|baixo|preparado)\b/.test(text)) return text;
  return text.replace(FEM_WORD, (_, a, b) => a + b.slice(0, -1) + 'a');
}
const FEM_NOUNS = new Set(['couve', 'alface', 'noz', 'nozes', 'raiz', 'pele', 'vagem', 'ervilha', 'água', 'carne', 'gordura', 'massa', 'torrada', 'farinha', 'manteiga', 'margarina', 'geleia', 'calda', 'salada', 'sopa', 'bebida', 'gemada', 'limonada', 'clara', 'gema', 'polpa', 'casca', 'semente', 'couve', 'folhas', 'castanha']);
function genderOf(text) {
  const w = text.split(/[\s,-]/)[0].toLowerCase();
  if (FEM_NOUNS.has(w)) return 'f';
  return /(a|ã|agem|ção|dade)$/.test(w) && !/^(dia|mapa|chá|sofá|tofu)$/.test(w) ? 'f' : 'm';
}

export function translateUsda(srDir, parseCsv, add) {
  const read = (f) => parseCsv(readFileSync(join(srDir, f), 'utf8'));
  const want = new Map([['1008', 'kcal'], ['1003', 'p'], ['1005', 'c'], ['1004', 'f']]);
  const values = new Map();
  for (const r of read('food_nutrient.csv')) {
    const key = want.get(r.nutrient_id);
    if (!key) continue;
    const v = values.get(r.fdc_id) ?? {};
    v[key] = Number(r.amount);
    values.set(r.fdc_id, v);
  }
  let added = 0; let dropped = 0; let duplicate = 0;
  for (const r of read('food.csv')) {
    if (SKIP_CATEGORY.has(r.food_category_id) || SKIP_TEXT.test(r.description) || BRAND.test(r.description.replace(/\b(NFS|NS|UPC|USA|SFA|CCC|NFDM|DHA|EPA|ALA)\b/g, ''))) continue;
    const v = values.get(r.fdc_id);
    if (!v || v.kcal === undefined) continue;
    const name = translate(r.description, r.food_category_id);
    if (!name) { dropped++; continue; }
    const ml = r.food_category_id === '14' || r.food_category_id === '28';
    if (add(name, v.kcal, v.p ?? 0, v.c ?? 0, v.f ?? 0, 2, ml, `u${r.fdc_id}`)) added++; else duplicate++;
  }
  if (process.env.SHOW_MISSING) {
    console.log([...missing].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.SHOW_MISSING)).map(([w, n]) => `${w} ${n}`).join(' | '));
  }
  return { added, dropped, duplicate };
}
