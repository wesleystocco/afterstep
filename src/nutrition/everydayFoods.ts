/**
 * Comidas e bebidas do dia a dia que a TACO não traz (lanches, fast food, bebidas, doces).
 * Valores médios de rótulos e tabelas brasileiras, por 100 g ou 100 ml: estimativa, não análise de laboratório.
 * Bebidas ficam em ml porque cada líquido tem um peso diferente; nas alcoólicas, as calorias incluem o álcool.
 *
 * Formato: [slug, nome, kcal, proteína, carboidrato, gordura, unidade, marcas, porções].
 * Marcas: acucar (bebida com açúcar), alcool, frito, ultra (ultraprocessado), doce, lanche (fast food).
 * Porções: "Nome:quantidade" separadas por |.
 */
export type FoodTag = 'acucar' | 'alcool' | 'frito' | 'ultra' | 'doce' | 'lanche';
export type FoodUnit = 'g' | 'ml';
type Row = readonly [string, string, number, number, number, number, FoodUnit, string, string];

export const EVERYDAY_SOURCE = 'Média de rótulos e tabelas';

export const EVERYDAY_FOODS: ReadonlyArray<Row> = [
  // Leites e bebidas sem álcool
  ['leite-integral', 'Leite integral', 60, 3.1, 4.6, 3.2, 'ml', '', 'Copo:200|Xícara:150|Caixa:1000'],
  ['leite-semidesnatado', 'Leite semidesnatado', 45, 3.1, 4.7, 1.5, 'ml', '', 'Copo:200|Xícara:150'],
  ['leite-desnatado', 'Leite desnatado', 35, 3.1, 4.9, 0, 'ml', '', 'Copo:200|Xícara:150'],
  ['cafe-com-leite', 'Café com leite, sem açúcar', 35, 1.9, 3, 1.7, 'ml', '', 'Xícara:150|Caneca:250'],
  ['cafe-com-leite-acucar', 'Café com leite e açúcar', 55, 1.7, 8, 1.6, 'ml', 'acucar', 'Xícara:150|Caneca:250'],
  ['cafe-com-acucar', 'Café coado com açúcar', 40, 0.3, 10, 0, 'ml', 'acucar', 'Cafezinho:50|Xícara:100|Caneca:200'],
  ['cappuccino', 'Cappuccino (preparado)', 60, 1.5, 10, 1.5, 'ml', 'acucar', 'Xícara:150|Copo:250'],
  ['refrigerante-zero', 'Refrigerante zero', 0, 0, 0, 0, 'ml', '', 'Copo:250|Lata:350|Garrafa:600'],
  ['refrigerante-laranja', 'Refrigerante de laranja', 42, 0, 10.5, 0, 'ml', 'acucar', 'Copo:250|Lata:350|Garrafa:600'],
  ['refrigerante-limao', 'Refrigerante de limão', 38, 0, 9.5, 0, 'ml', 'acucar', 'Copo:250|Lata:350|Garrafa:600'],
  ['suco-caixinha', 'Suco de caixinha (néctar)', 55, 0.2, 13.5, 0, 'ml', 'acucar', 'Caixinha:200|Copo:250|Litro:1000'],
  ['refresco-po', 'Refresco em pó, preparado com açúcar', 35, 0, 8.6, 0, 'ml', 'acucar', 'Copo:250|Jarra:1000'],
  ['refresco-po-zero', 'Refresco em pó zero, preparado', 2, 0, 0.5, 0, 'ml', '', 'Copo:250|Jarra:1000'],
  ['suco-uva-integral', 'Suco de uva integral', 70, 0.3, 17, 0, 'ml', '', 'Copo:200|Garrafa:300'],
  ['suco-natural-fruta', 'Suco natural de fruta, sem açúcar', 40, 0.5, 9.5, 0.1, 'ml', '', 'Copo:250|Copo grande:400'],
  ['suco-natural-acucar', 'Suco natural de fruta com açúcar', 60, 0.5, 14.5, 0.1, 'ml', 'acucar', 'Copo:250|Copo grande:400'],
  ['cha-gelado', 'Chá gelado pronto', 27, 0, 6.7, 0, 'ml', 'acucar', 'Copo:250|Garrafa:300|Garrafa grande:1500'],
  ['cha-sem-acucar', 'Chá sem açúcar', 1, 0, 0.2, 0, 'ml', '', 'Xícara:200|Caneca:300'],
  ['energetico', 'Energético', 45, 0, 11, 0, 'ml', 'acucar', 'Lata:250|Lata grande:473'],
  ['energetico-zero', 'Energético zero', 2, 0, 0.5, 0, 'ml', '', 'Lata:250|Lata grande:473'],
  ['bebida-lactea', 'Bebida láctea / iogurte de beber', 70, 2, 11.5, 1.6, 'ml', 'acucar', 'Garrafinha:170|Copo:200'],
  ['vitamina-banana', 'Vitamina de banana com leite, sem açúcar', 75, 2.8, 11, 2.2, 'ml', '', 'Copo:300|Copo grande:500'],
  ['caldo-de-cana', 'Caldo de cana', 70, 0, 18, 0, 'ml', 'acucar', 'Copo:300|Copo grande:500'],
  ['agua-tonica', 'Água tônica', 35, 0, 8.8, 0, 'ml', 'acucar', 'Lata:350'],
  // Bebidas alcoólicas
  ['cerveja-pilsen', 'Cerveja pilsen', 42, 0.3, 3.3, 0, 'ml', 'alcool', 'Copo:300|Lata:350|Long neck:355|Latão:473|Garrafa:600'],
  ['cerveja-puro-malte', 'Cerveja puro malte', 45, 0.4, 3.5, 0, 'ml', 'alcool', 'Copo:300|Lata:350|Long neck:355|Latão:473|Garrafa:600'],
  ['cerveja-ipa', 'Cerveja IPA / artesanal', 60, 0.5, 4.5, 0, 'ml', 'alcool', 'Copo:300|Long neck:355|Garrafa:500'],
  ['chope', 'Chope', 42, 0.3, 3.3, 0, 'ml', 'alcool', 'Tulipa:300|Caneca:500'],
  ['cerveja-sem-alcool', 'Cerveja sem álcool', 20, 0.2, 4.5, 0, 'ml', '', 'Lata:350|Long neck:355'],
  ['vinho-tinto', 'Vinho tinto', 85, 0.1, 2.6, 0, 'ml', 'alcool', 'Taça:150|Garrafa:750'],
  ['vinho-branco', 'Vinho branco', 82, 0.1, 2.6, 0, 'ml', 'alcool', 'Taça:150|Garrafa:750'],
  ['espumante', 'Espumante', 75, 0.1, 1.5, 0, 'ml', 'alcool', 'Taça:120|Garrafa:750'],
  ['cachaca', 'Cachaça', 220, 0, 0, 0, 'ml', 'alcool', 'Dose:50|Dose dupla:100'],
  ['vodka', 'Vodka', 220, 0, 0, 0, 'ml', 'alcool', 'Dose:50|Dose dupla:100'],
  ['whisky', 'Uísque', 220, 0, 0, 0, 'ml', 'alcool', 'Dose:50|Dose dupla:100'],
  ['gin', 'Gim', 220, 0, 0, 0, 'ml', 'alcool', 'Dose:50|Dose dupla:100'],
  ['caipirinha', 'Caipirinha', 130, 0.1, 13, 0, 'ml', 'alcool acucar', 'Copo:300'],
  ['caipiroska', 'Caipiroska', 130, 0.1, 13, 0, 'ml', 'alcool acucar', 'Copo:300'],
  ['gin-tonica', 'Gim-tônica', 70, 0, 6, 0, 'ml', 'alcool acucar', 'Copo:300|Taça:400'],
  ['vodka-ice', 'Vodka ice', 70, 0, 10.6, 0, 'ml', 'alcool acucar', 'Garrafa:275'],
  // Lanches, salgados e fast food
  ['pizza-mucarela', 'Pizza de muçarela', 260, 11, 29, 11, 'g', 'lanche', 'Fatia:110|2 fatias:220'],
  ['pizza-calabresa', 'Pizza de calabresa', 270, 12, 28, 12, 'g', 'lanche', 'Fatia:110|2 fatias:220'],
  ['pizza-portuguesa', 'Pizza portuguesa', 250, 12, 27, 10, 'g', 'lanche', 'Fatia:110|2 fatias:220'],
  ['x-burguer', 'X-burguer de lanchonete', 265, 13.5, 24, 12.5, 'g', 'lanche', 'Lanche:180'],
  ['x-salada', 'X-salada', 230, 12, 20, 11, 'g', 'lanche', 'Lanche:220'],
  ['x-bacon', 'X-bacon', 285, 15, 20, 16, 'g', 'lanche', 'Lanche:230'],
  ['hamburguer-fast-food', 'Hambúrguer de fast food simples', 250, 13, 26, 10, 'g', 'lanche ultra', 'Lanche:120|Duplo:220'],
  ['cachorro-quente', 'Cachorro-quente', 250, 9, 26, 12, 'g', 'lanche ultra', 'Unidade:180'],
  ['pastel-carne', 'Pastel de carne, frito', 388, 10.1, 43.8, 20.1, 'g', 'frito', 'Pastel médio:80|Pastel de feira:150'],
  ['pastel-queijo', 'Pastel de queijo, frito', 422, 8.7, 45.9, 22.7, 'g', 'frito', 'Pastel médio:80|Pastel de feira:150'],
  ['esfiha-carne', 'Esfiha de carne', 270, 12, 32, 10, 'g', 'lanche', 'Unidade:80'],
  ['kibe-frito', 'Quibe frito', 255, 13, 20, 14, 'g', 'frito', 'Unidade:80'],
  ['empada-frango', 'Empada de frango', 330, 8, 30, 20, 'g', 'lanche', 'Unidade:70'],
  ['enroladinho-salsicha', 'Enroladinho de salsicha', 330, 9, 32, 18, 'g', 'frito ultra', 'Unidade:70'],
  ['misto-quente', 'Misto-quente', 285, 15, 27, 13, 'g', 'lanche', 'Unidade:120'],
  ['pao-na-chapa', 'Pão na chapa com manteiga', 360, 7.5, 50, 14, 'g', '', 'Unidade:60'],
  ['nuggets', 'Nuggets de frango', 280, 14, 17, 17, 'g', 'frito ultra', '4 unidades:80|6 unidades:120|10 unidades:200'],
  ['salsicha', 'Salsicha', 240, 12, 3, 20, 'g', 'ultra', 'Unidade:50'],
  ['bacon-frito', 'Bacon frito', 540, 37, 1.5, 42, 'g', 'frito ultra', 'Fatia:10|Porção:30'],
  ['batata-chips', 'Batata chips (salgadinho)', 540, 6, 52, 34, 'g', 'frito ultra', 'Pacote pequeno:45|Pacote médio:100'],
  ['salgadinho-milho', 'Salgadinho de milho', 500, 6, 60, 26, 'g', 'ultra', 'Pacote pequeno:45|Pacote médio:100'],
  ['pipoca-micro', 'Pipoca de micro-ondas', 480, 8, 55, 25, 'g', 'ultra', 'Pacote:100|Meio pacote:50'],
  ['sushi', 'Sushi variado', 150, 5, 28, 2, 'g', '', 'Peça:30|10 peças:300'],
  ['temaki-salmao', 'Temaki de salmão', 170, 7, 25, 5, 'g', '', 'Unidade:180'],
  // Pratos de todo dia
  ['prato-feito', 'Prato feito (arroz, feijão, carne e salada)', 150, 8, 18, 5, 'g', '', 'Prato:450|Prato grande:600'],
  ['macarrao-cozido', 'Macarrão cozido', 158, 5.8, 31, 0.9, 'g', '', 'Escumadeira:110|Prato:220'],
  ['lasanha', 'Lasanha à bolonhesa', 165, 8.5, 15, 8, 'g', '', 'Pedaço:250'],
  ['strogonoff-frango', 'Strogonoff de frango', 160, 14, 4, 10, 'g', '', 'Concha:150'],
  ['strogonoff-carne', 'Strogonoff de carne', 175, 15, 4, 11, 'g', '', 'Concha:150'],
  ['frango-assado-pele', 'Frango assado com pele', 220, 26, 0, 12.5, 'g', '', 'Coxa:100|Pedaço:150'],
  ['frango-frito', 'Frango frito empanado', 260, 22, 8, 15, 'g', 'frito', 'Pedaço:120'],
  ['bife-acebolado', 'Bife acebolado', 205, 27, 3, 9.5, 'g', '', 'Bife:120'],
  ['carne-de-panela', 'Carne de panela', 190, 26, 2, 9, 'g', '', 'Porção:150'],
  ['tilapia-grelhada', 'Tilápia grelhada', 128, 26, 0, 2.7, 'g', '', 'Filé:120'],
  ['peixe-frito', 'Peixe frito empanado', 230, 18, 9, 13, 'g', 'frito', 'Filé:120'],
  ['escondidinho-carne', 'Escondidinho de carne', 150, 8, 14, 7, 'g', '', 'Porção:250'],
  ['panqueca-carne', 'Panqueca de carne', 190, 9, 18, 9, 'g', '', 'Unidade:120'],
  ['omelete-simples', 'Omelete simples', 160, 11, 1, 12, 'g', '', 'Unidade:100'],
  ['ovo-mexido', 'Ovo mexido com manteiga', 200, 13, 1, 16, 'g', '', '1 ovo:60|2 ovos:120'],
  ['sopa-legumes', 'Sopa de legumes', 45, 1.8, 7, 1, 'ml', '', 'Prato:300|Caneca:250'],
  ['salada-temperada', 'Salada verde com azeite', 40, 1, 3, 3, 'g', '', 'Prato:100'],
  ['molho-tomate', 'Molho de tomate pronto', 40, 1.4, 7.7, 0.5, 'g', '', 'Colher:30|Porção:60'],
  ['tapioca-goma', 'Tapioca (só a goma)', 240, 0, 60, 0, 'g', '', 'Tapioca:50|Grande:80'],
  ['tapioca-queijo', 'Tapioca com queijo', 250, 7, 40, 7, 'g', '', 'Unidade:100'],
  ['crepioca', 'Crepioca', 180, 10, 14, 9, 'g', '', 'Unidade:100'],
  ['pao-forma-branco', 'Pão de forma branco', 250, 9, 46, 3, 'g', '', 'Fatia:25|2 fatias:50'],
  ['bisnaguinha', 'Bisnaguinha', 300, 8.5, 55, 5, 'g', 'ultra', 'Unidade:20|3 unidades:60'],
  ['requeijao', 'Requeijão', 257, 9.6, 2.4, 23.4, 'g', '', 'Colher:30'],
  ['queijo-coalho', 'Queijo coalho', 300, 21, 2, 23, 'g', '', 'Espeto:60'],
  ['ketchup', 'Ketchup', 110, 1.5, 26, 0.2, 'g', 'ultra', 'Sachê:12|Colher:15'],
  ['granola', 'Granola', 420, 9, 65, 13, 'g', '', 'Colher:15|Porção:40'],
  ['pasta-amendoim', 'Pasta de amendoim', 590, 25, 20, 47, 'g', '', 'Colher:15|2 colheres:30'],
  ['whey', 'Whey protein (pó)', 390, 78, 8, 5, 'g', '', 'Dose:30'],
  ['barra-proteina', 'Barra de proteína', 400, 33, 40, 13, 'g', 'ultra', 'Barra:45'],
  ['barra-cereal', 'Barra de cereal', 380, 5, 72, 9, 'g', 'ultra', 'Barra:22'],
  // Doces
  ['chocolate-ao-leite', 'Chocolate ao leite', 540, 7.2, 59.6, 30.3, 'g', 'doce', 'Quadradinho:5|Barra pequena:25|Barra:90'],
  ['bombom', 'Bombom', 480, 5, 60, 24, 'g', 'doce ultra', 'Unidade:20'],
  ['biscoito-recheado', 'Biscoito recheado', 480, 5.5, 69, 20, 'g', 'doce ultra', '3 biscoitos:30|Pacote:130'],
  ['brigadeiro', 'Brigadeiro', 400, 4.5, 60, 15, 'g', 'doce', 'Unidade:20'],
  ['sorvete-massa', 'Sorvete de massa', 200, 3.5, 24, 10, 'g', 'doce', 'Bola:60|2 bolas:120'],
  ['picole-fruta', 'Picolé de fruta', 85, 0.2, 21, 0, 'g', 'doce', 'Unidade:60'],
  ['acai-tigela', 'Açaí na tigela (com xarope)', 110, 0.7, 21.5, 3.7, 'g', 'doce', 'Copo 300 ml:300|Copo 500 ml:500'],
  ['pudim', 'Pudim de leite', 230, 5.5, 36, 7, 'g', 'doce', 'Fatia:100'],
  ['bolo-simples', 'Bolo simples (fubá, laranja)', 330, 5, 52, 11, 'g', 'doce', 'Fatia:60'],
  ['brownie', 'Brownie', 420, 5, 55, 20, 'g', 'doce', 'Pedaço:60'],
  ['pacoca', 'Paçoca', 480, 14, 52, 24, 'g', 'doce', 'Unidade:20'],
  ['churros', 'Churros com doce de leite', 380, 5, 45, 20, 'g', 'doce frito', 'Unidade:90'],
];

export interface FoodInfo {
  unit: FoodUnit;
  tags: FoodTag[];
  portions: Array<{ label: string; amount: number }>;
}

const parsePortions = (s: string): FoodInfo['portions'] =>
  s ? s.split('|').map((p) => { const [label, n] = p.split(':'); return { label, amount: Number(n) }; }) : [];
const parseTags = (s: string): FoodTag[] => (s ? (s.split(' ') as FoodTag[]) : []);

/** Unidade, marcas e porções dos alimentos da TACO que precisam de mais do que "100 g". */
const TACO_INFO: Record<string, [FoodUnit, string, string]> = {
  'suco-laranja': ['ml', '', 'Copo:250|Copo grande:400'],
  'leite-achocolatado': ['ml', 'acucar', 'Caixinha:200|Copo:250'],
  cafe: ['ml', '', 'Cafezinho:50|Xícara:100|Caneca:200'],
  'agua-de-coco': ['ml', '', 'Copo:300|Caixinha:330|Coco:400'],
  'refrigerante-cola': ['ml', 'acucar', 'Copo:250|Lata:350|Garrafa:600|Garrafa 2 L:2000'],
  'refrigerante-guarana': ['ml', 'acucar', 'Copo:250|Lata:350|Garrafa:600|Garrafa 2 L:2000'],
  isotonico: ['ml', 'acucar', 'Garrafa:500'],
  'bebida-soja': ['ml', '', 'Copo:200|Caixinha:200'],
  'iogurte-morango': ['g', 'acucar', 'Pote:170'],
  'iogurte-natural': ['g', '', 'Pote:170'],
  'batata-frita': ['g', 'frito lanche', 'Pequena:80|Média:120|Grande:170'],
  coxinha: ['g', 'frito', 'Unidade:80|Grande:130'],
  'pao-de-queijo': ['g', '', 'Unidade:25|Grande:60'],
  'ovo-frito': ['g', 'frito', '1 ovo:50|2 ovos:100'],
  'ovo-cozido': ['g', '', '1 ovo:50|2 ovos:100'],
  'pao-frances': ['g', '', 'Pão:50|2 pães:100'],
  'macarrao-instantaneo': ['g', 'ultra', 'Pacote:85'],
  mortadela: ['g', 'ultra', 'Fatia:15'],
  'biscoito-maisena': ['g', 'ultra', '5 biscoitos:30'],
  'biscoito-cream-cracker': ['g', 'ultra', '5 biscoitos:30'],
  'chocolate-meio-amargo': ['g', 'doce', 'Quadradinho:5|Barra pequena:25'],
  'bolo-chocolate': ['g', 'doce', 'Fatia:60'],
  'doce-de-leite': ['g', 'doce', 'Colher:20'],
  'leite-condensado': ['g', 'doce', 'Colher:20'],
  acucar: ['g', 'doce', 'Colher de chá:5|Colher de sopa:12'],
  mel: ['g', '', 'Colher:15'],
  'banana-prata': ['g', '', 'Unidade:70'],
  maca: ['g', '', 'Unidade:130'],
  'arroz-branco-cozido': ['g', '', 'Escumadeira cheia:100|Colher de servir:45|Prato:200'],
  'feijao-carioca': ['g', '', 'Concha:140'],
  'feijao-preto': ['g', '', 'Concha:140'],
  'frango-peito-grelhado': ['g', '', 'Filé:120'],
  'hamburguer-grelhado': ['g', 'ultra', 'Unidade:90'],
};

const INFO = new Map<string, FoodInfo>();
for (const [slug, [unit, tags, portions]] of Object.entries(TACO_INFO)) INFO.set(slug, { unit, tags: parseTags(tags), portions: parsePortions(portions) });
for (const [slug, , , , , , unit, tags, portions] of EVERYDAY_FOODS) INFO.set(slug, { unit, tags: parseTags(tags), portions: parsePortions(portions) });

const DEFAULT_INFO: FoodInfo = { unit: 'g', tags: [], portions: [] };

/** Unidade, marcas e porções de um alimento da base, pelo slug. */
export const foodInfo = (slug: string): FoodInfo => INFO.get(slug) ?? DEFAULT_INFO;
