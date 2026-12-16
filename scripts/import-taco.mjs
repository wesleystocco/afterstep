// Gera supabase/migrations/0006_foods_taco.sql a partir da TACO 4ª edição (NEPA/UNICAMP, 2011).
// Fonte oficial: https://www.nepa.unicamp.br/arquivo/uploads/taco-4-edicao-ampliada-e-revisada/taco_4_edicao_ampliada_e_revisada/
// Uso: baixe o PDF, rode `pdftotext -enc UTF-8 -table taco.pdf taco.txt` (xpdf 4) e depois `node scripts/import-taco.mjs taco.txt`.
// Os valores (por 100 g) vêm só do arquivo; aqui ficam apenas a escolha dos itens e o nome curto mostrado no app.
import { readFileSync, writeFileSync } from 'node:fs';

// [nome exato na TACO, slug, nome no app]. A chave é o nome: na extração do PDF o número da linha pode vir deslocado.
const PICK = [
  ['Arroz, tipo 1, cozido', 'arroz-branco-cozido', 'Arroz branco, cozido'], ['Arroz, integral, cozido', 'arroz-integral-cozido', 'Arroz integral, cozido'],
  ['Aveia, flocos, crua', 'aveia-flocos', 'Aveia em flocos'], ['Pão, trigo, francês', 'pao-frances', 'Pão francês'], ['Pão, trigo, forma, integral', 'pao-forma-integral', 'Pão de forma integral'],
  ['Torrada, pão francês', 'torrada', 'Torrada de pão francês'], ['Pão, de queijo, assado', 'pao-de-queijo', 'Pão de queijo, assado'], ['Biscoito, salgado, cream cracker', 'biscoito-cream-cracker', 'Biscoito cream cracker'],
  ['Biscoito, doce, maisena', 'biscoito-maisena', 'Biscoito maisena'], ['Cuscuz, de milho, cozido com sal', 'cuscuz-milho', 'Cuscuz de milho, cozido'], ['Pipoca, com óleo de soja, sem sal', 'pipoca', 'Pipoca com óleo, sem sal'],
  ['Macarrão, trigo, cru', 'macarrao-cru', 'Macarrão de trigo, cru'], ['Macarrão, instantâneo', 'macarrao-instantaneo', 'Macarrão instantâneo'], ['Milho, fubá, cru', 'fuba', 'Fubá de milho'],
  ['Polenta, pré-cozida', 'polenta', 'Polenta pré-cozida'], ['Farinha, de mandioca, torrada', 'farinha-mandioca-torrada', 'Farinha de mandioca, torrada'], ['Mandioca, farofa, temperada', 'farofa', 'Farofa de mandioca, temperada'],
  ['Farinha, de trigo', 'farinha-trigo', 'Farinha de trigo'], ['Cereal matinal, milho', 'cereal-matinal-milho', 'Cereal matinal de milho'], ['Bolo, pronto, chocolate', 'bolo-chocolate', 'Bolo de chocolate'],
  ['Batata, doce, cozida', 'batata-doce-cozida', 'Batata-doce, cozida'], ['Batata, inglesa, cozida', 'batata-cozida', 'Batata inglesa, cozida'], ['Batata, inglesa, frita', 'batata-frita', 'Batata frita'],
  ['Mandioca, cozida', 'mandioca-cozida', 'Mandioca, cozida'], ['Nhoque, batata, cozido', 'nhoque', 'Nhoque de batata, cozido'], ['Abóbora, cabotian, cozida', 'abobora-cabotia-cozida', 'Abóbora cabotiá, cozida'],
  ['Abobrinha, italiana, cozida', 'abobrinha-cozida', 'Abobrinha, cozida'], ['Alface, americana, crua', 'alface-americana', 'Alface americana'], ['Alface, crespa, crua', 'alface-crespa', 'Alface crespa'],
  ['Beterraba, cozida', 'beterraba-cozida', 'Beterraba, cozida'], ['Brócolis, cozido', 'brocolis-cozido', 'Brócolis, cozido'], ['Cenoura, cozida', 'cenoura-cozida', 'Cenoura, cozida'],
  ['Cenoura, crua', 'cenoura-crua', 'Cenoura, crua'], ['Chuchu, cozido', 'chuchu-cozido', 'Chuchu, cozido'], ['Couve, manteiga, refogada', 'couve-refogada', 'Couve, refogada'],
  ['Couve-flor, cozida', 'couve-flor-cozida', 'Couve-flor, cozida'], ['Cebola, crua', 'cebola-crua', 'Cebola, crua'], ['Pepino, cru', 'pepino', 'Pepino'],
  ['Pimentão, verde, cru', 'pimentao-verde', 'Pimentão verde'], ['Repolho, branco, cru', 'repolho', 'Repolho'], ['Rúcula, crua', 'rucula', 'Rúcula'], ['Tomate, com semente, cru', 'tomate', 'Tomate'],
  ['Vagem, crua', 'vagem', 'Vagem, crua'], ['Abacate, cru', 'abacate', 'Abacate'], ['Abacaxi, cru', 'abacaxi', 'Abacaxi'], ['Açaí, polpa, congelada', 'acai-polpa', 'Açaí, polpa'],
  ['Acerola, crua', 'acerola', 'Acerola'], ['Banana, prata, crua', 'banana-prata', 'Banana-prata'], ['Banana, nanica, crua', 'banana-nanica', 'Banana-nanica'],
  ['Goiaba, vermelha, com casca, crua', 'goiaba', 'Goiaba vermelha'], ['Kiwi, cru', 'kiwi', 'Kiwi'], ['Laranja, pêra, crua', 'laranja-pera', 'Laranja-pera'], ['Laranja, pêra, suco', 'suco-laranja', 'Suco de laranja-pera'],
  ['Maçã, Argentina, com casca, crua', 'maca', 'Maçã com casca'], ['Mamão, Formosa, cru', 'mamao-formosa', 'Mamão formosa'], ['Mamão, Papaia, cru', 'mamao-papaia', 'Mamão papaia'],
  ['Manga, Tommy Atkins, crua', 'manga', 'Manga Tommy'], ['Maracujá, cru', 'maracuja', 'Maracujá'], ['Melancia, crua', 'melancia', 'Melancia'], ['Melão, cru', 'melao', 'Melão'],
  ['Mexerica, Rio, crua', 'mexerica', 'Mexerica'], ['Morango, cru', 'morango', 'Morango'], ['Pêra, Park, crua', 'pera', 'Pera'], ['Uva, Itália, crua', 'uva', 'Uva Itália'],
  ['Azeite, de oliva, extra virgem', 'azeite-oliva', 'Azeite de oliva extra virgem'], ['Óleo, de soja', 'oleo-soja', 'Óleo de soja'], ['Manteiga, com sal', 'manteiga', 'Manteiga com sal'],
  ['Margarina, com óleo hidrogenado, com sal (65% de lipídeos)', 'margarina', 'Margarina com sal'], ['Atum, conserva em óleo', 'atum-oleo', 'Atum em conserva no óleo'], ['Salmão, sem pele, fresco, grelhado', 'salmao-grelhado', 'Salmão grelhado'],
  ['Sardinha, conserva em óleo', 'sardinha-lata', 'Sardinha em conserva no óleo'], ['Abadejo, filé, congelado, grelhado', 'peixe-branco-grelhado', 'Abadejo, filé grelhado'], ['Merluza, filé, assado', 'merluza-assada', 'Merluza, filé assado'],
  ['Camarão, Rio Grande, grande, cru', 'camarao-cru', 'Camarão, cru'], ['Carne, bovina, acém, moído, cozido', 'carne-moida', 'Carne moída (acém), cozida'], ['Carne, bovina, contra-filé, sem gordura, grelhado', 'contra-file-grelhado', 'Contrafilé sem gordura, grelhado'],
  ['Carne, bovina, filé mingnon, sem gordura, grelhado', 'file-mignon-grelhado', 'Filé-mignon, grelhado'], ['Carne, bovina, miolo de alcatra, sem gordura, grelhado', 'alcatra-grelhada', 'Alcatra, grelhada'], ['Carne, bovina, patinho, sem gordura, grelhado', 'patinho-grelhado', 'Patinho, grelhado'],
  ['Carne, bovina, picanha, com gordura, grelhada', 'picanha-grelhada', 'Picanha com gordura, grelhada'], ['Carne, bovina, lagarto, cozido', 'lagarto-cozido', 'Lagarto, cozido'], ['Carne, bovina, coxão mole, sem gordura, cozido', 'coxao-mole-cozido', 'Coxão mole, cozido'],
  ['Carne, bovina, costela, assada', 'costela-assada', 'Costela bovina, assada'], ['Frango, peito, sem pele, grelhado', 'frango-peito-grelhado', 'Peito de frango grelhado'], ['Frango, peito, sem pele, cru', 'frango-peito-cru', 'Peito de frango cru'], ['Frango, peito, sem pele, cozido', 'frango-peito-cozido', 'Peito de frango cozido'],
  ['Frango, coxa, sem pele, cozida', 'frango-coxa-cozida', 'Coxa de frango sem pele, cozida'], ['Frango, sobrecoxa, sem pele, assada', 'frango-sobrecoxa-assada', 'Sobrecoxa sem pele, assada'], ['Frango, filé, à milanesa', 'frango-milanesa', 'Filé de frango à milanesa'],
  ['Coxinha de frango, frita', 'coxinha', 'Coxinha de frango'], ['Hambúrguer, bovino, grelhado', 'hamburguer-grelhado', 'Hambúrguer bovino, grelhado'], ['Lingüiça, frango, grelhada', 'linguica-frango', 'Linguiça de frango, grelhada'],
  ['Lingüiça, porco, grelhada', 'linguica-porco', 'Linguiça de porco, grelhada'], ['Porco, lombo, assado', 'lombo-porco-assado', 'Lombo de porco, assado'], ['Porco, bisteca, grelhada', 'bisteca-grelhada', 'Bisteca de porco, grelhada'],
  ['Presunto, sem capa de gordura', 'presunto', 'Presunto sem capa de gordura'], ['Mortadela', 'mortadela', 'Mortadela'], ['Peru, congelado, assado', 'peru-assado', 'Peru, assado'],
  ['Iogurte, natural', 'iogurte-natural', 'Iogurte natural'], ['Iogurte, natural, desnatado', 'iogurte-desnatado', 'Iogurte natural desnatado'], ['Iogurte, sabor morango', 'iogurte-morango', 'Iogurte sabor morango'],
  // Leite fluido fica fora: a TACO não traz os macronutrientes dele (marcados com *).
  ['Leite, de vaca, achocolatado', 'leite-achocolatado', 'Leite achocolatado'], ['Leite, de vaca, integral, pó', 'leite-integral-po', 'Leite integral em pó'],
  ['Queijo, minas, frescal', 'queijo-minas-frescal', 'Queijo minas frescal'], ['Queijo, mozarela', 'mucarela', 'Queijo muçarela'], ['Queijo, parmesão', 'parmesao', 'Queijo parmesão'],
  ['Queijo, prato', 'queijo-prato', 'Queijo prato'], ['Queijo, ricota', 'ricota', 'Ricota'], ['Creme de Leite', 'creme-de-leite', 'Creme de leite'], ['Leite, condensado', 'leite-condensado', 'Leite condensado'],
  ['Café, infusão 10%', 'cafe', 'Café coado'], ['Coco, água de', 'agua-de-coco', 'Água de coco'], ['Refrigerante, tipo cola', 'refrigerante-cola', 'Refrigerante de cola'],
  ['Refrigerante, tipo guaraná', 'refrigerante-guarana', 'Refrigerante de guaraná'], ['Cerveja, pilsen', 'cerveja', 'Cerveja pilsen'], ['Bebida isotônica, sabores variados', 'isotonico', 'Bebida isotônica'],
  ['Ovo, de galinha, inteiro, cozido/10minutos', 'ovo-cozido', 'Ovo cozido'], ['Ovo, de galinha, inteiro, frito', 'ovo-frito', 'Ovo frito'], ['Ovo, de galinha, inteiro, cru', 'ovo-cru', 'Ovo inteiro, cru'], ['Ovo, de galinha, clara, cozida/10minutos', 'clara-cozida', 'Clara de ovo, cozida'],
  ['Omelete, de queijo', 'omelete-queijo', 'Omelete de queijo'], ['Açúcar, refinado', 'acucar', 'Açúcar refinado'], ['Mel, de abelha', 'mel', 'Mel'], ['Chocolate, meio amargo', 'chocolate-meio-amargo', 'Chocolate meio amargo'],
  ['Doce, de leite, cremoso', 'doce-de-leite', 'Doce de leite'], ['Achocolatado, pó', 'achocolatado-po', 'Achocolatado em pó'], ['Maionese, tradicional com ovos', 'maionese', 'Maionese'],
  ['Estrogonofe de frango', 'estrogonofe-frango', 'Estrogonofe de frango'], ['Feijoada', 'feijoada', 'Feijoada'], ['Feijão tropeiro mineiro', 'feijao-tropeiro', 'Feijão tropeiro'],
  ['Macarrão, molho bolognesa', 'macarrao-bolonhesa', 'Macarrão à bolonhesa'], ['Yakisoba', 'yakisoba', 'Yakisoba'], ['Tabule', 'tabule', 'Tabule'],
  ['Feijão, carioca, cozido', 'feijao-carioca', 'Feijão carioca, cozido'], ['Feijão, preto, cozido', 'feijao-preto', 'Feijão preto, cozido'], ['Lentilha, cozida', 'lentilha', 'Lentilha, cozida'],
  ['Grão-de-bico, cru', 'grao-de-bico-cru', 'Grão-de-bico, cru'], ['Ervilha, enlatada, drenada', 'ervilha', 'Ervilha enlatada'], ['Soja, queijo (tofu)', 'tofu', 'Tofu'],
  ['Amendoim, torrado, salgado', 'amendoim', 'Amendoim torrado'], ['Soja, extrato solúvel, natural, fluido', 'bebida-soja', 'Bebida de soja'], ['Castanha-de-caju, torrada, salgada', 'castanha-caju', 'Castanha-de-caju'],
  ['Castanha-do-Brasil, crua', 'castanha-para', 'Castanha-do-pará'], ['Amêndoa, torrada, salgada', 'amendoa', 'Amêndoa torrada'], ['Noz, crua', 'noz', 'Noz'], ['Linhaça, semente', 'linhaca', 'Linhaça'],
  ['Coco, cru', 'coco', 'Coco'],
];
// Leite fluido fica fora: a TACO não traz os macronutrientes dele (marcados com *).

// Itens em que a TACO marca umidade, proteína ou carboidrato como NA (não analisado): gordura pura, vale 0.
const NA_IS_ZERO = new Set(['Azeite, de oliva, extra virgem', 'Óleo, de soja', 'Manteiga, com sal']);
// Valores conhecidos da TACO, conferidos para garantir que nome e números da linha ficaram juntos.
const ANCHORS = {
  'Frango, peito, sem pele, grelhado': [159, 32.0, 2.5, 0], 'Frango, peito, sem pele, cru': [119, 21.5, 3.0, 0], 'Arroz, tipo 1, cozido': [128, 2.5, 0.2, 28.1],
  'Feijão, carioca, cozido': [76, 4.8, 0.5, 13.6], 'Banana, prata, crua': [98, 1.3, 0.1, 26.0],
  'Ovo, de galinha, inteiro, cozido/10minutos': [146, 13.3, 9.5, 0.6], 'Pão, trigo, francês': [300, 8.0, 3.1, 58.6],
};

const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/);
const tok = '(?:\\d+(?:,\\d+)?|NA|Tr|\\*)';
const re = new RegExp(`^\\s*\\d{1,3}\\s+(\\D.*?)\\s+(${tok}(?:\\s+${tok}){6,})\\s*$`);
const norm = (t) => t.replace(/\s+/g, ' ').trim();
const value = (t) => (t === 'Tr' ? 0 : /^\d/.test(t) ? Number(t.replace(',', '.')) : null);
const table = new Map();
for (const line of lines) {
  const m = line.match(re);
  if (!m || table.has(norm(m[1]))) continue; // a Tabela 1 (centesimal) vem primeiro no arquivo
  const t = m[2].trim().split(/\s+/);
  // colunas: umidade, kcal, kJ, proteína, lipídeos, colesterol, carboidrato, fibra, cinzas
  table.set(norm(m[1]), { taco: norm(m[1]), moisture: value(t[0]), kcal: value(t[1]), kj: value(t[2]), protein: value(t[3]), fat: value(t[4]), carbs: value(t[6]), ash: value(t[8]) });
}

const skipped = [];
const rows = PICK.flatMap(([taco, slug, name]) => {
  const r = table.get(taco);
  if (!r) throw new Error(`TACO "${taco}" não encontrado`);
  if (NA_IS_ZERO.has(taco)) for (const k of ['moisture', 'ash', 'protein', 'carbs']) r[k] ??= 0;
  for (const k of ['protein', 'fat', 'carbs']) {
    if (r[k] === null) { skipped.push(`${taco} (${k} sem valor na TACO)`); return []; }
  }
  if (r.kcal === null || r.kj === null || Math.abs(r.kj / 4.184 - r.kcal) > 3) { skipped.push(`${taco} (kcal e kJ não batem)`); return []; }
  // Na TACO o carboidrato é calculado por diferença: umidade + proteína + lipídeos + carboidrato + cinzas = 100 g.
  const sum = (r.moisture ?? 0) + r.protein + r.fat + r.carbs + (r.ash ?? 0);
  if (r.moisture === null || Math.abs(sum - 100) > 2) { skipped.push(`${taco} (soma ${sum.toFixed(1)} g)`); return []; }
  const a = ANCHORS[taco];
  if (a && [r.kcal, r.protein, r.fat, r.carbs].some((v, i) => v !== a[i])) throw new Error(`${taco}: ${[r.kcal, r.protein, r.fat, r.carbs]} difere da TACO ${a}`);
  return [{ slug, name, ...r }];
});
for (const t of Object.keys(ANCHORS)) if (!rows.some((r) => r.taco === t)) throw new Error(`âncora fora da lista: ${t}`);
if (new Set(rows.map((r) => r.slug)).size !== rows.length) throw new Error('slug repetido');

const q = (s) => `'${s.replace(/'/g, "''")}'`;
const sql = `-- AFTERSTEP: base de alimentos (${rows.length} itens) da TACO 4ª edição, NEPA/UNICAMP, 2011. Valores por 100 g.
-- Gerado por scripts/import-taco.mjs a partir do PDF oficial. Não editar à mão.
-- Executar no SQL Editor do Supabase DEPOIS de 0005_nutrition.sql. Pode ser executado mais de uma vez.

insert into public.foods (slug, name, kcal, protein_g, carbs_g, fat_g, source) values
${rows.map((r) => `  (${q(r.slug)}, ${q(r.name)}, ${r.kcal}, ${r.protein}, ${r.carbs}, ${r.fat}, ${q(`TACO 4ª ed.: ${r.taco}`)})`).join(',\n')}
on conflict (slug) do update set name = excluded.name, kcal = excluded.kcal, protein_g = excluded.protein_g,
  carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, source = excluded.source, updated_at = now();
`;
writeFileSync('supabase/migrations/0006_foods_taco.sql', sql);
console.log(`ok: ${rows.length} alimentos`);
if (skipped.length) console.log(`fora (sem valor oficial completo): ${skipped.join('; ')}`);
