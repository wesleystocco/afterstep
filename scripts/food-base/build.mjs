// Gera src/nutrition/foodBaseData.json, a base grande de alimentos que o app carrega na primeira busca.
//
// Uso: node scripts/food-base/build.mjs <pasta-dos-dados>
// A pasta precisa ter (baixados das fontes oficiais, nunca versionados):
//   taco_composicao.csv            TACO 4ª ed., NEPA/UNICAMP (via github.com/brolesi/taco, licença MIT)
//   pof.csv                        IBGE, POF 2008-2009, Tabela de composição nutricional dos alimentos consumidos no Brasil
//                                  (tabelacompleta.xls convertido para CSV com as colunas codigo,alimento,cod_preparo,preparo,kcal,proteina,lipideos,carboidrato)
//   pratos_brasileiros_estimativas.csv   kit de pratos do dono do app (só kcal; macros estimados aqui por tipo de prato)
//   sr/FoodData_Central_sr_legacy_food_csv_2018-04/   USDA FoodData Central SR Legacy (domínio público), traduzido por dicionário
//
// Saída: { sources: string[], foods: [nome, kcal, proteína, carboidrato, gordura, fonte, ml?, id][] }, valores por 100 g (bebidas: 100 ml).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXTRAS } from './extras.mjs';
import { translateUsda } from './usda.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Diga a pasta dos dados: node scripts/food-base/build.mjs <pasta>');
const root = new URL('../../', import.meta.url);

export const SOURCES = [
  'TACO 4ª ed. (NEPA/UNICAMP)',
  'IBGE, POF 2008-2009',
  'USDA FoodData Central (SR Legacy), nome traduzido',
  'Estimativa de receita (kit de pratos)',
  'Estimativa de receita',
];

/** CSV com aspas, vírgulas e quebras de linha dentro das aspas. */
export function parseCsv(text) {
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const readCsv = (file) => parseCsv(readFileSync(join(dir, file), 'utf8'));
const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && String(v).trim() !== '' ? n : null; };
const r1 = (n) => Math.round((n ?? 0) * 10) / 10;
export const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- acentos para os nomes do IBGE, que vêm em maiúsculas sem acento ----------
const ACCENT = new Map();
function learnAccents(text) {
  for (const w of text.toLowerCase().split(/[^a-zà-ÿ]+/)) {
    // Palavras de uma ou duas letras (a, e, as) não ganham acento: "à" e "é" mudariam o sentido. Só pó e pé.
    if (!w || fold(w) === w || (fold(w).length <= 2 && !['po', 'pe'].includes(fold(w)))) continue;
    ACCENT.set(fold(w), w);
  }
}
const MANUAL_ACCENTS = `não grão grãos pão pães feijão açúcar café chá pó óleo filé purê açaí maçã mamão limão melão camarão salmão requeijão
  coração fígado língua água amêndoa pêssego maracujá jiló abóbora brócolis macarrão picolé acarajé vatapá paçoca francês inglês líquido
  sólido açucarado néctar solúvel orgânico mocotó tacacá hambúrguer jacaré pé baião pequi cupuaçu bacuri tucumã umbu cajá caqui
  graviola maniçoba pirão tucupi jambu beiju mungunzá quibebe cuscuz sarapatel buchada carneiro galinhada pastéis salsichão
  presuntada lingüiça linguiça mortadela salame chouriço torresmo pururuca miúdos moela fígados rã siri sururu mexilhão lagosta polvo
  lula robalo pintado tucunaré tambaqui pacu piranha traíra jaraqui dourado badejo cação pescada merluza tilápia bacalhau sardinha
  atum anchova manjuba pirarucu surubim curimatã corvina namorado sapoti mangaba araticum buriti bacaba patauá pupunha juçara
  ingá jenipapo cambuci uvaia pitanga acerola carambola tamarindo nêspera romã lichia kiwi mirtilo framboesa amora morango
  pera ameixa damasco tâmara figo uva-passa avelã nozes castanha-do-pará amendoim pistache macadâmia gergelim linhaça
  milho-verde pipoca canjica pamonha curau polenta fubá farinha tapioca polvilho sagu mandioca aipim macaxeira inhame cará
  batata-baroa mandioquinha beterraba cenoura chuchu abobrinha berinjela pimentão pepino quiabo maxixe vagem ervilha lentilha
  grão-de-bico soja couve repolho acelga almeirão chicória rúcula agrião espinafre alface salsa cebolinha coentro manjericão
  orégano hortelã alecrim louro cominho açafrão cúrcuma colorau urucum páprica pimenta-do-reino gengibre alho cebola tomate
  lácteo lácteos achocolatado iogurte coalhada requeijão ricota muçarela mussarela parmesão provolone gorgonzola catupiry cottage
  biscoito bolacha rosquinha bolo torta pudim mousse sorvete picolé gelatina geleia doce goiabada marmelada cocada quindim
  brigadeiro beijinho pé-de-moleque rapadura melado mel xarope achocolatado cacau chocolate bombom
  aí após até também fécula cevada malte destilado fermentado alcoólica alcoólico não-alcoólico energético isotônico refrigerante
  vitamínico proteico calórico dietético light diet zero salgadinho salgado frituras empanado milanês milanesa
  ensopado refogado grelhado cozido assado frito cru crua defumado desidratado em pó instantâneo tradicional caseiro industrializado
  carcaça miúdo miúdos búfala jabá músculo lagarto acém peixe-espada salsichão hambúrguer almôndega quibe kibe esfirra empadinha
  preparação sanduíche pizza lasanha nhoque canelone ravióli capeletti panqueca crepe omelete fritada suflê`;
learnAccents(MANUAL_ACCENTS);

function accent(text) {
  return text.replace(/[a-z]+/g, (w) => ACCENT.get(w) ?? w);
}

const PREP = {
  'NAO SE APLICA': null, 'COZIDO(A)': ['cozido', 'cozida'], 'FRITO(A)': ['frito', 'frita'], 'ASSADO(A)': ['assado', 'assada'],
  'REFOGADO(A)': ['refogado', 'refogada'], 'CRU(A)': ['cru', 'crua'], ENSOPADO: ['ensopado', 'ensopada'],
  'GRELHADO(A)/BRASA/CHURRASCO': ['grelhado', 'grelhada'], 'MOLHO VERMELHO': ['ao molho vermelho', 'ao molho vermelho'],
  'EMPANADO(A)/A MILANESA': ['empanado', 'empanada'], SOPA: ['em sopa', 'em sopa'], 'AO VINAGRETE': ['ao vinagrete', 'ao vinagrete'],
  'MOLHO BRANCO': ['ao molho branco', 'ao molho branco'], 'AO ALHO E OLEO': ['ao alho e óleo', 'ao alho e óleo'],
  'COM MANTEIGA/OLEO': ['com manteiga ou óleo', 'com manteiga ou óleo'], MINGAU: ['em mingau', 'em mingau'],
};

/** Substantivos femininos que não terminam em a. */
const FEMININE = new Set(['carne', 'couve', 'alface', 'noz', 'raiz', 'pele', 'perdiz', 'codorna', 'vagem', 'ervilha', 'rã', 'ra', 'mae', 'mãe', 'cerveja']);

const sentence = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Nome do IBGE em português com acento: "FEIJAO PRETO" + "COZIDO(A)" vira "Feijão preto, cozido". */
export function pofName(food, prep) {
  let base = food.trim().replace(/\s+/g, ' ').toLowerCase();
  base = base.replace(/\bnao especificad[oa]\b/g, '').replace(/\(\s*\)/g, '').replace(/\s(n|ne|se|s|co)$/, (_, r) => ` (${{ n: 'Norte', ne: 'Nordeste', se: 'Sudeste', s: 'Sul', co: 'Centro-Oeste' }[r]})`).replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  base = accent(base).replace(/\ba milanesa\b/g, 'à milanesa').replace(/\bpe de moleque\b/g, 'pé de moleque');
  const p = PREP[prep.trim()];
  if (p === undefined) throw new Error('preparo desconhecido: ' + prep);
  if (!p) return sentence(base);
  if (p.some((w) => fold(base).includes(fold(w)))) return sentence(base);
  const head = base.split(/[\s(,-]/)[0];
  const feminine = (/a$|ã$|agem$|dade$|ção$/.test(head) || FEMININE.has(fold(head))) && !/^(feijao|feijão|dia|mapa|sofá)$/.test(head);
  return sentence(`${base}, ${p[feminine ? 1 : 0]}`);
}

// ---------- kit: só kcal; macros pelo perfil de cada tipo de prato ----------
const PROFILES = [
  [/air fryer sem óleo/i, [8, 85, 7]],
  [/empanad/i, [28, 22, 50]],
  [/batata frita|mandioca frita|polenta frita/i, [5, 52, 43]],
  [/strogonoff/i, [30, 15, 55]],
  [/lasanha|panqueca|escondidinho/i, [22, 38, 40]],
  [/macarrão/i, [11, 60, 29]],
  [/feijoada/i, [25, 30, 45]],
  [/carreteiro|galinhada/i, [18, 55, 27]],
  [/pizza|misto|hambúrguer/i, [18, 42, 40]],
  [/coxinha|pastel/i, [12, 42, 46]],
  [/pão de queijo/i, [8, 45, 47]],
  [/brigadeiro|pudim|bolo/i, [7, 58, 35]],
  [/farofa/i, [5, 55, 40]],
  [/maionese|salpicão/i, [12, 30, 58]],
  [/creme de milho|purê/i, [10, 55, 35]],
  [/leite desnatado/i, [39, 56, 5]],
  [/leite integral/i, [21, 30, 49]],
  [/vitamina/i, [13, 67, 20]],
  [/suco|refrigerante|água de coco|café/i, [3, 97, 0]],
  [/frango|churrasco|carne|bife|fricassê/i, [42, 6, 52]],
];
function kitMacros(name, kcal) {
  const hit = PROFILES.find(([re]) => re.test(name));
  if (!hit) throw new Error('prato sem perfil: ' + name);
  const [p, c, f] = hit[1];
  return [r1((kcal * p) / 100 / 4), r1((kcal * c) / 100 / 4), r1((kcal * f) / 100 / 9)];
}

const DRINK = /^(suco|refrigerante|água|agua|café|cafe|chá|cha|leite|bebida|cerveja|chope|vinho|cachaça|aguardente|vodka|uísque|whisky|licor|refresco|néctar|nectar|caldo de cana|vitamina|iogurte líquido|energético|isotônico|achocolatado líquido|batida|caipirinha|rum|gim|mate)\b/i;

// ---------- monta ----------
const foods = [];
const seen = new Set();
const ALCOHOL = /cacha|aguardente|vinho|cerveja|chope|licor|vodka|u[ií]sque|whisk|rum\b|gim\b|gin\b|caipiri|batida|conhaque|saqu|sak[eê]|quent[aã]o|alcoholic|liqueur|mojito|aperol|spritz|champanhe|champagne|sidra|martini|vermute|dreher|catuaba|alco[oó]lic|espumante|tequila|drink/i;
// Diet e light usam polióis (cerca de 2,4 kcal/g), que a conta de 4 kcal/g superestima.
const POLYOL = /\b(diet|light|zero)\b|chiclete/i;
export const rejected = [];
const appValues = new Set();
function add(name, kcal, p, c, f, src, ml, id) {
  if (kcal === null || !name) return false;
  // Fonte com erro de digitação (kcal que não fecham com os macros) fica de fora. Álcool tem 7 kcal/g e não entra na conta.
  const macro = (p ?? 0) * 4 + (c ?? 0) * 4 + (f ?? 0) * 9;
  if (!ALCOHOL.test(name) && !POLYOL.test(name) && Math.abs(macro - kcal) > Math.max(40, kcal * 0.35)) { rejected.push(`${name} (${Math.round(kcal)} kcal, macros dão ${Math.round(macro)})`); return false; }
  const key = fold(name);
  if (seen.has(key)) return false;
  // Mesmo alimento que o app já tem com outro nome ("Frango, peito, sem pele, grelhado" = "Peito de frango grelhado").
  if (src === 0 && appValues.has(`${Math.round(kcal)}|${r1(p)}|${r1(c)}|${r1(f)}`)) return false;
  seen.add(key);
  foods.push([name, Math.round(kcal), r1(p), r1(c), r1(f), src, ml ? 1 : 0, id]);
  return true;
}

// Nomes que o app já traz (tacoFoods.ts e everydayFoods.ts) ficam de fora: o app já tem esses, com porções.
const appText = readFileSync(new URL('src/nutrition/tacoFoods.ts', root), 'utf8') + readFileSync(new URL('src/nutrition/everydayFoods.ts', root), 'utf8');
for (const m of appText.matchAll(/^\s*\[\s*["']([^"']+)["'],\s*["']([^"']+)["'],\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/gm)) {
  seen.add(fold(m[2]));
  appValues.add(`${Math.round(Number(m[3]))}|${r1(Number(m[4]))}|${r1(Number(m[5]))}|${r1(Number(m[6]))}`);
}
learnAccents(appText);

const taco = readCsv('taco_composicao.csv');
for (const r of taco) learnAccents(r.descricao);
for (const r of taco) {
  add(r.descricao.trim(), num(r.energia_kcal), num(r.proteina_g), num(r.carboidrato_g), num(r.lipideos_g), 0, DRINK.test(r.descricao), `t${r.numero_alimento}`);
}

const kitFile = existsSync(join(dir, 'pratos_brasileiros_estimativas.csv')) ? 'pratos_brasileiros_estimativas.csv' : null;
if (kitFile) {
  for (const r of readCsv(kitFile)) {
    learnAccents(r.nome);
    const kcal = num(r.kcal_estimadas_por_100g);
    const [p, c, f] = kitMacros(r.nome, kcal);
    add(r.nome.trim(), kcal, p, c, f, 3, r.unidade_base === 'ml' || r.categoria === 'Bebidas', `k${r.slug}`);
  }
}

for (const [name, kcal, p, c, f, unit, alcoholic] of EXTRAS) {
  learnAccents(name);
  const macroKcal = p * 4 + c * 4 + f * 9;
  if (!alcoholic && kcal > 5 && Math.abs(macroKcal - kcal) / kcal > 0.12) throw new Error(`macros não batem com as kcal: ${name} (${macroKcal} x ${kcal})`);
  add(name, kcal, p, c, f, 4, unit === 'ml', `e${fold(name).replace(/[^a-z0-9]+/g, '-')}`);
}

for (const r of readCsv('pof.csv')) {
  const name = pofName(r.alimento, r.preparo);
  add(name, num(r.kcal), num(r.proteina), num(r.carboidrato), num(r.lipideos), 1, DRINK.test(name), `p${r.codigo}-${r.cod_preparo}`);
}

const brazil = foods.length;
const srDir = join(dir, 'sr', 'FoodData_Central_sr_legacy_food_csv_2018-04');
let usda = { added: 0, dropped: 0, duplicate: 0 };
if (existsSync(srDir)) usda = translateUsda(srDir, parseCsv, add);

writeFileSync(new URL('src/nutrition/foodBaseData.json', root), JSON.stringify({ sources: SOURCES, foods }));
if (process.env.SHOW_REJECTED) console.log(rejected.join('\n'));
console.log(`${rejected.length} itens descartados porque as kcal não fecham com os macros.`);
console.log(`foodBaseData.json: ${foods.length} alimentos (${brazil} de fontes brasileiras e estimativas, ${usda.added} do USDA traduzidos, ${usda.dropped} do USDA sem tradução completa ficaram de fora)`);
