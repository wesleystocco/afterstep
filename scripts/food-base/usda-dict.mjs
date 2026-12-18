// Dicionário inglês → português para os nomes do USDA SR Legacy.
// Palavras: "en=pt:m" ou ":f" substantivo; "en=pt~" adjetivo que flexiona (o→a); "en=pt/pta" adjetivo com as duas formas;
// "en=pt" adjetivo invariável; "en=pt!" palavra de ligação (mantém a ordem); "en=-" some do nome.
// Frases: o trecho inteiro entre vírgulas (ou entre palavras de ligação) vira o texto da direita; vazio some.

export const PHRASES = `
without salt=sem sal | with salt=com sal | no salt added=sem sal | with salt added=com sal | without salt added=sem sal
without added salt=sem sal | salt added in processing=com sal | salt not added in processing=sem sal | lightly salted=levemente salgado
mature seeds=grãos maduros | immature seeds=grãos verdes | meat only=só a carne | meat and skin=carne com pele | skin only=só a pele
flesh and skin=polpa com casca | with skin=com pele | without skin=sem pele | includes skin=com pele | cooked in skin=cozido com casca
dry mix=mistura seca | broilers or fryers=- | broiler or fryers=- | broilers=- | fryers=- | roasting=- | stewing=- | capons=-
solids and liquids=com o líquido | drained solids=escorrido | drained solids with bone=escorrido, com espinha | dry heat=calor seco | moist heat=calor úmido
alcoholic beverage=bebida alcoólica | mixed species=- | all classes=- | all types=- | all varieties=- | all=- | regular pack=-
commercially prepared=industrializado | commercial=industrializado | prepared from recipe=receita caseira | prepared-from-recipe=receita caseira
home-prepared=caseiro | home prepared=caseiro | homemade=caseiro | from recipe=receita caseira
salad dressing=molho para salada | ready-to-serve=pronto para servir | ready to serve=pronto para servir | ready-to-eat=pronto para comer
ready to eat=pronto para comer | ready-to-drink=pronto para beber | ready to drink=pronto para beber | ready-to-heat=pronto para aquecer
ready-to-bake=pronto para assar | ready-to-bake or -fry=pronto para assar ou fritar | with added solution=com solução adicionada
reduced fat=com gordura reduzida | low fat=baixo teor de gordura | low-fat=baixo teor de gordura | lowfat=baixo teor de gordura
fat-free=sem gordura | fat free=sem gordura | nonfat=desnatado | reduced sodium=com sódio reduzido | low sodium=baixo teor de sódio
reduced calorie=com calorias reduzidas | reduced-calorie=com calorias reduzidas | low calorie=baixa caloria | reduced sugar=com açúcar reduzido
no sugar added=sem adição de açúcar | without added sugar=sem adição de açúcar | with added sugar=com açúcar | sugar free=sem açúcar | sugar-free=sem açúcar
prepared with equal volume water=preparado com água | prepared with water=preparado com água | cooked with water=preparado com água
prepared with equal volume milk=preparado com leite | prepared with whole milk=preparado com leite integral | prepared with 2% milk=preparado com leite semidesnatado
made with low fat milk=preparado com leite semidesnatado | made with whole milk=preparado com leite integral
dark meat=carne escura | light meat=carne branca | frozen concentrate=concentrado congelado | peanut butter=pasta de amendoim
sweet peppers=pimentão | chili peppers=pimenta | snap beans=vagem | cranberry beans=feijão-rajado | french beans=feijão-francês | black turtle beans=feijão-preto | small white beans=feijão-branco | great northern beans=feijão-branco
winter squash=abóbora | summer squash=abobrinha | pinto beans=feijão-carioca | non-fat=sem gordura | nondairy=sem lactose | non-dairy=sem lactose | split peas=ervilha partida
sesame seed kernels=semente de gergelim | sesame seeds=semente de gergelim | sunflower seeds=semente de girassol | pumpkin seeds=semente de abóbora | puff pastry=massa folhada | sun-dried=seco ao sol
corn-based=à base de milho | rice-based=à base de arroz | deep-fried=frito | hearts of palm=palmito | pigeon peas=feijão-guandu | cream cheese=cream cheese | blue cheese=gorgonzola
parmesan cheese=queijo parmesão | provolone cheese=queijo provolone | cheddar cheese=queijo cheddar | swiss cheese=queijo suíço | feta cheese=queijo feta | brie cheese=queijo brie | gouda cheese=queijo gouda | romano cheese=queijo romano
mozzarella cheese=muçarela | ricotta cheese=ricota | cottage cheese=queijo cottage
gluten-free=sem glúten | gluten free=sem glúten | wheat flour=farinha de trigo | french fried=frito | french fries=batata frita
potato chips=batata chips | tortilla chips=chips de tortilha | refrigerated dough=massa refrigerada | retail parts=-
dry roasted=torrado a seco | oil roasted=torrado com óleo | oil-roasted=torrado com óleo | margarine-like=tipo margarina
from whole bird=- | pie crust=massa de torta | with added calcium=com cálcio adicionado | granola bars=barra de granola | granola bar=barra de granola
ice creams=sorvete | ice cream=sorvete | canned or bottled=em lata ou garrafa | heavy syrup pack=em calda grossa | heavy syrup=em calda grossa
light syrup pack=em calda leve | light syrup=em calda leve | extra heavy syrup pack=em calda extra grossa | extra light syrup=em calda bem leve
water pack=em água | juice pack=em suco | syrup pack=em calda | vacuum pack=embalado a vácuo
with added ascorbic acid=com vitamina C | without added ascorbic acid=sem vitamina C | with added vitamin c=com vitamina C
long-grain=grão longo | medium-grain=grão médio | short-grain=grão curto | sweet potato=batata-doce | sweet potatoes=batata-doce
vegetable oil spread=creme vegetal | frozen novelties=sobremesa gelada | pasteurized process=processado
with added vitamin a and vitamin d=com vitaminas A e D | with added vitamin d=com vitamina D | vitamins a and d=vitaminas A e D
without added vitamin a and vitamin d=sem vitaminas A e D | fortified with vitamin d=com vitamina D | with added nutrients=enriquecido
pork and beef=porco e boi | beef and pork=boi e porco | orange juice=suco de laranja | apple juice=suco de maçã | grape juice=suco de uva
grapefruit juice=suco de toranja | pineapple juice=suco de abacaxi | lemon juice=suco de limão | lime juice=suco de lima | tomato juice=suco de tomate
cranberry juice cocktail=bebida de cranberry | original seasoning=tempero original | with aspartame=com aspartame | tomato products=derivado de tomate
with creme filling=com recheio cremoso | rice cakes=biscoito de arroz | brown rice=arroz integral | white rice=arroz branco | wild rice=arroz selvagem
coconut cream=creme de coco | coconut milk=leite de coco | coconut water=água de coco | coconut meat=polpa de coco | oat bran=farelo de aveia
salad or cooking=para salada ou cozinha | frozen entree=prato congelado | hash brown=batata rösti | hash browns=batata rösti
turnip greens=folhas de nabo | mustard greens=folhas de mostarda | beet greens=folhas de beterraba | as purchased=-
oven-heated=aquecido no forno | mixed nuts=castanhas sortidas | whole-grain=integral | whole grain=integral | whole wheat=integral | whole-wheat=integral
clam chowder=sopa cremosa de vôngole | plain or buttermilk=simples | cream substitute=substituto de creme | gelatin desserts=gelatina | gelatin dessert=gelatina
fruit cocktail=salada de frutas em calda | mung beans=feijão-moyashi | sunflower seed kernels=semente de girassol | self-rising=com fermento
corn flour=farinha de milho | regular and quick=- | danish pastry=folhado dinamarquês | leavening agents=fermento | standard-type=-
breakfast type=de café da manhã | chickpeas=grão-de-bico | garbanzo beans=grão-de-bico | table blends=- | french dressing=molho francês
italian dressing=molho italiano | ranch dressing=molho ranch | thousand island=molho rosé | nonfat milk=leite desnatado | skim milk=leite desnatado
whole milk=leite integral | 2% milk=leite semidesnatado | 1% milk=leite semidesnatado | low fat milk=leite semidesnatado | dehydrated=desidratado
brussels sprouts=couve-de-bruxelas | macaroni and cheese=macarrão com queijo | edible-podded=- | chicken noodle=canja com macarrão
corn grits=canjiquinha | breaded and fried=empanado e frito | canned in oil=em lata, em óleo | fish oil=óleo de peixe | malted drink mix=mistura para bebida maltada
barbecue-flavor=sabor churrasco | trail mix=mix de castanhas e frutas secas | baked snack crackers=biscoito salgado assado | fruit salad=salada de frutas
diluted with 3 volume water=diluído em água | cheese-flavor=sabor queijo | frozen yogurts=frozen de iogurte | frozen yogurt=frozen de iogurte
kernels cut off cob=em grãos | whole kernel=em grãos | kernels on cob=na espiga | on the cob=na espiga | on cob=na espiga
sesame butter=pasta de gergelim | all-purpose=para todos os usos | rice and vermicelli mix=mistura de arroz e aletria | chocolate covered=coberto com chocolate
chocolate-covered=coberto com chocolate | par fried=pré-frito | freeze-dried=liofilizado | cashew nuts=castanha de caju | fresh-refrigerated=refrigerado
meat and poultry=carne e frango | peas and carrots=ervilha e cenoura | luncheon meat=fiambre | cream of chicken=creme de frango | cream of mushroom=creme de cogumelos
chicken broth=caldo de galinha | beef broth=caldo de carne | vegetable broth=caldo de legumes | new england=- | pan-fried=frito na frigideira
standard snack-type=- | milk based=à base de leite | cocoa mix=achocolatado em pó | higher fat=mais gordo | pudding-type=tipo pudim
special dietary=dietético | fully cooked=pré-cozido | orange-flavor drink=bebida sabor laranja | great northern=feijão-branco
cookie-type=tipo biscoito | confectioner coating=cobertura | caramel custard=pudim de caramelo | soft-serve=sorvete expresso | milk chocolate=chocolate ao leite
dark chocolate=chocolate amargo | white chocolate=chocolate branco | semisweet chocolate=chocolate meio amargo | pie fillings=recheio de torta | pie filling=recheio de torta
includes from concentrate=- | toaster pastries=pastel doce de torradeira | with nuts=com castanhas | flavors other than chocolate=outros sabores
bamboo shoots=broto de bambu | exposed to ultraviolet light=- | with peanuts=com amendoim | without peanuts=sem amendoim | stir-fried=salteado
crookneck and straightneck=- | lima beans=feijão-de-lima | kidney beans=feijão-vermelho | black beans=feijão-preto | navy beans=feijão-branco
pinto beans=feijão-carioca | pink beans=feijão-rosinha | white beans=feijão-branco | small white=- | snap beans=vagem | green beans=vagem
string beans=vagem | yellow beans=feijão-amarelo | baked beans=feijão cozido com molho | refried beans=feijão refrito | cowpeas=feijão-fradinho
blackeyes=feijão-fradinho | adzuki beans=feijão-azuki | soy sauce=molho shoyu | soy milk=leite de soja | soymilk=leite de soja | tofu=tofu
french toast=rabanada | english muffins=muffin inglês | english muffin=muffin inglês | corn chips=salgadinho de milho | cheese puffs=salgadinho de queijo
corn dogs=salsicha empanada | hot dog=cachorro-quente | sweet rolls=pão doce | dinner rolls=pãozinho | hard rolls=pão francês | hamburger rolls=pão de hambúrguer
hot dog rolls=pão de cachorro-quente | pita bread=pão sírio | bagels=bagel | croissants=croissant | biscuits=biscoito amanteigado | cornbread=pão de milho
coffeecake=bolo de café | pound cake=bolo inglês | sponge cake=pão de ló | angelfood=bolo de anjo | cheesecake=cheesecake | brownies=brownie
graham crackers=biscoito integral | saltines=bolacha de água e sal | animal crackers=biscoito de bichinhos | vanilla wafers=biscoito wafer de baunilha
fig bars=biscoito recheado de figo | oatmeal cookies=biscoito de aveia | sugar cookies=biscoito de açúcar | peanut butter cookies=biscoito de pasta de amendoim
chocolate chip cookies=biscoito com gotas de chocolate | chocolate chip=com gotas de chocolate | sandwich-type=recheado | chocolate sandwich=biscoito recheado de chocolate
creme-filled=com recheio cremoso | cream-filled=com recheio cremoso | jelly beans=bala de goma | gumdrops=bala de goma | hard candy=bala dura
marshmallows=marshmallow | fudge=fudge | toffee=toffee | caramels=bala de caramelo | lollipops=pirulito | candy corn=bala de milho
peanut brittle=pé de moleque | sesame crunch=crocante de gergelim | maple syrup=xarope de bordo | corn syrup=xarope de milho | pancake syrup=calda para panqueca
chocolate syrup=calda de chocolate | molasses=melaço | honey=mel | jams and preserves=geleia | jellies=geleia | marmalade=geleia de laranja
fruit punch=ponche de frutas | lemonade=limonada | limeade=limonada de lima | iced tea=chá gelado | sports drink=bebida esportiva
energy drink=energético | club soda=água com gás | tonic water=água tônica | ginger ale=refrigerante de gengibre | root beer=refrigerante root beer
cola=refrigerante de cola | carbonated beverage=refrigerante | soft drink=refrigerante | instant coffee=café solúvel | brewed coffee=café coado
espresso=café expresso | cappuccino=cappuccino | herbal tea=chá de ervas | green tea=chá verde | black tea=chá preto | chamomile=chá de camomila
distilled=destilado | 80 proof=40% de álcool | 86 proof=43% de álcool | 90 proof=45% de álcool | 94 proof=47% de álcool | 100 proof=50% de álcool
table wine=vinho de mesa | red wine=vinho tinto | white wine=vinho branco | dessert wine=vinho de sobremesa | cooking wine=vinho para culinária
light beer=cerveja leve | regular beer=cerveja | malt beverage=bebida maltada | coffee liqueur=licor de café | creme de menthe=licor de menta
daiquiri=daiquiri | pina colada=piña colada | tequila sunrise=tequila sunrise | whiskey sour=whiskey sour | eggnog=gemada
sour cream=creme azedo | cream cheese=cream cheese | cottage cheese=queijo cottage | cheddar=cheddar | mozzarella=muçarela | parmesan=parmesão
provolone=provolone | ricotta=ricota | swiss=suíço | brie=brie | camembert=camembert | gouda=gouda | feta=feta | roquefort=roquefort | blue=gorgonzola
american=- | colby=colby | monterey=monterey | muenster=muenster | edam=edam | fontina=fontina | gruyere=gruyère | limburger=limburger
romano=romano | neufchatel=neufchâtel | queso anejo=queijo envelhecido | queso fresco=queijo fresco | goat=de cabra | half and half=creme de leite leve
heavy whipping=creme de leite fresco | light whipping=creme de leite leve | whipped topping=chantili | whipped cream=chantili | evaporated milk=leite evaporado
condensed milk=leite condensado | sweetened condensed=leite condensado | dry milk=leite em pó | powdered milk=leite em pó | buttermilk=leitelho
yogurt=iogurte | kefir=kefir | egg white=clara de ovo | egg whites=clara de ovo | egg yolk=gema de ovo | whole egg=ovo inteiro
egg substitute=substituto de ovo | hard-boiled=cozido | poached=pochê | scrambled=mexido | omelet=omelete
olive oil=azeite de oliva | canola oil=óleo de canola | corn oil=óleo de milho | soybean oil=óleo de soja | sunflower oil=óleo de girassol
peanut oil=óleo de amendoim | sesame oil=óleo de gergelim | coconut oil=óleo de coco | palm oil=azeite de dendê | vegetable oil=óleo vegetal
shortening=gordura vegetal | lard=banha | margarine=margarina | butter=manteiga | ghee=manteiga ghee | mayonnaise=maionese
salmon=salmão | tuna=atum | cod=bacalhau fresco | haddock=hadoque | halibut=linguado | tilapia=tilápia | catfish=bagre | trout=truta | sardine=sardinha
mackerel=cavala | herring=arenque | anchovy=anchova | pollock=polaca | sea bass=robalo | swordfish=peixe-espada | snapper=pargo | grouper=garoupa
shrimp=camarão | crab=caranguejo | lobster=lagosta | clam=vôngole | clams=vôngole | mussels=mexilhão | oysters=ostra | oyster=ostra | scallops=vieira
scallop=vieira | squid=lula | octopus=polvo | crayfish=lagostim | surimi=kani | caviar=caviar
`;

export const WORDS = `
with=com! | without=sem! | and=e! | or=ou! | in=em! | from=de! | for=para! | to=a! | of=de! | on=em! | by=por! | as=como! | at=a!
than=que! | not=não! | no=sem! | plus=mais! | per=por! | other=outro~ | added=adicionado~ | includes=- | include=- | including=-
the=- | a=- | an=- | only=só | also=- | type=- | types=- | style=- | variety=- | varieties=- | kind=- | form=- | made=feito~ | brand=- | product=- | products=-
s=- | d=- | e=- | c=- | b=- | n=- | o=- | x=-
cooked=cozido~ | boiled=cozido~ | raw=cru/crua | fresh=fresco~ | frozen=congelado~ | canned=enlatado~ | dried=seco~ | dry=seco~ | drained=escorrido~
roasted=assado~ | baked=assado~ | fried=frito~ | broiled=grelhado~ | grilled=grelhado~ | braised=refogado~ | stewed=ensopado~ | steamed=cozido no vapor/cozida no vapor
microwaved=feito no micro-ondas/feita no micro-ondas | simmered=cozido~ | sauteed=salteado~ | toasted=torrado~ | smoked=defumado~ | cured=curado~
salted=salgado~ | unsalted=sem sal | sweetened=adoçado~ | unsweetened=sem açúcar | heated=aquecido~ | unheated=sem aquecer | prepared=preparado~
unprepared=não preparado/não preparada | uncooked=cru/crua | reheated=reaquecido~ | chilled=gelado~ | refrigerated=refrigerado~ | pasteurized=pasteurizado~
enriched=enriquecido~ | unenriched=não enriquecido/não enriquecida | fortified=fortificado~ | bleached=branqueado~ | unbleached=não branqueado/não branqueada
mashed=amassado~ | sliced=fatiado~ | chopped=picado~ | diced=em cubos | shredded=ralado~ | grated=ralado~ | ground=moído~ | minced=picado~ | whole=inteiro~
halves=metades | pieces=em pedaços | cubed=em cubos | cut=cortado~ | peeled=descascado~ | unpeeled=com casca | pitted=sem caroço | seedless=sem semente | seeded=com semente
breaded=empanado~ | battered=empanado~ | coated=coberto~ | covered=coberto~ | filled=recheado~ | stuffed=recheado~ | glazed=glaçado~ | frosted=com cobertura | iced=com cobertura
plain=simples | regular=tradicional | original=tradicional | classic=tradicional | traditional=tradicional | instant=instantâneo~ | quick=rápido~ | mix=mistura:f | mixes=mistura:f
concentrate=concentrado:m | concentrated=concentrado~ | diluted=diluído~ | undiluted=puro~ | condensed=condensado~ | evaporated=evaporado~ | powdered=em pó | powder=pó:m
liquid=líquido~ | solid=sólido~ | solids=sólidos | liquids=líquido:m | creamy=cremoso~ | crunchy=crocante | chunky=com pedaços | smooth=liso~ | soft=macio~ | hard=duro~
thick=grosso~ | thin=fino~ | light=light | lite=light | diet=diet | reduced=reduzido~ | low=baixo~ | high=alto~ | lean=magro~ | fat=gordura:f | fatty=gorduroso~
sodium=sódio:m | salt=sal:m | sugar=açúcar:m | sugars=açúcar:m | calorie=caloria:f | calories=calorias:f | protein=proteína:f | fiber=fibra:f | vitamin=vitamina:f | vitamins=vitaminas:f
calcium=cálcio:m | iron=ferro:m | added=adicionado~ | free=- | natural=natural | organic=orgânico~ | imitation=imitação:f | substitute=substituto:m | blend=mistura:f
sweet=doce | sour=azedo~ | bitter=amargo~ | spicy=picante | hot=picante | mild=suave | salty=salgado~ | flavored=aromatizado~ | flavor=sabor:m | flavors=sabores:m
white=branco~ | black=preto~ | red=vermelho~ | green=verde | yellow=amarelo~ | brown=marrom | purple=roxo~ | pink=rosa | orange=laranja:f | golden=dourado~ | dark=escuro~
large=grande | small=pequeno~ | medium=médio~ | mini=mini | baby=baby | young=jovem | mature=maduro~ | immature=verde | ripe=maduro~ | unripe=verde | new=novo~ | old=velho~
wild=selvagem | farmed=de criação | domesticated=doméstico~ | common=comum | mixed=misto~ | assorted=sortido~ | various=variado~ | special=especial | standard=padrão
italian=italiano~ | french=francês | chinese=chinês | japanese=japonês | mexican=mexicano~ | greek=grego~ | spanish=espanhol/espanhola | german=alemão/alemã
american=americano~ | english=inglês | swiss=suíço~ | danish=dinamarquês | european=europeu/europeia | asian=asiático~ | oriental=oriental | thai=tailandês
atlantic=do atlântico | pacific=do pacífico | california=- | florida=- | hawaii=- | eastern=- | western=- | northern=- | southern=- | alaska=- | gulf=-
whole=inteiro~ | half=meio~ | part=parte:f | parts=partes:f | piece=pedaço:m | slice=fatia:f | slices=fatias:f | stick=palito:m | sticks=palitos:m | bar=barra:f | bars=barra:f
meat=carne:f | meats=carnes:f | skin=pele:f | bone=osso:m | bones=ossos:m | boneless=sem osso | flesh=polpa:f | fat=gordura:f | lean=magro~ | giblets=miúdos:m
breast=peito:m | thigh=sobrecoxa:f | thighs=sobrecoxa:f | drumstick=coxa:f | drumsticks=coxa:f | wing=asa:f | wings=asa:f | leg=coxa:f | back=dorso:m | neck=pescoço:m
liver=fígado:m | heart=coração:m | gizzard=moela:f | tongue=língua:f | kidney=rim:m | kidneys=rim:m | tenders=filezinho:m | nuggets=nuggets:m | patty=hambúrguer:m | patties=hambúrguer:m
chicken=frango:m | turkey=peru:m | duck=pato:m | goose=ganso:m | quail=codorna:f | pheasant=faisão:m | squab=pombo:m | cornish=- | game=- | hen=galinha:f | hens=galinha:f
beef=carne bovina:f | pork=carne suína:f | lamb=cordeiro:m | veal=vitela:f | ham=presunto:m | bacon=bacon:m | sausage=linguiça:f | sausages=linguiça:f | salami=salame:m
bologna=mortadela:f | frankfurter=salsicha:f | frankfurters=salsicha:f | franks=salsicha:f | wiener=salsicha:f | pepperoni=pepperoni:m | bratwurst=salsichão:m | kielbasa=linguiça polonesa:f
pastrami=pastrami:m | corned=- | jerky=charque:m | meatballs=almôndega:f | meatball=almôndega:f | meatloaf=bolo de carne:m | spam=fiambre:m | pate=patê:m | liverwurst=patê de fígado:m
fish=peixe:m | seafood=frutos do mar:m | shellfish=frutos do mar:m | crustaceans=crustáceo:m | mollusks=molusco:m | fillet=filé:m | fillets=filé:m | steak=bife:m | steaks=bife:m | roe=ova:f
egg=ovo:m | eggs=ovo:m | yolk=gema:f | albumen=clara:f | milk=leite:m | cheese=queijo:m | cheeses=queijo:m | cream=creme:m | creams=creme:m | creamer=creme para café:m | whey=soro de leite:m
butter=manteiga:f | yogurt=iogurte:m | yogurts=iogurte:m | ice=gelo:m | custard=pudim:m | custards=pudim:m | pudding=pudim:m | puddings=pudim:m | dessert=sobremesa:f | desserts=sobremesa:f
milkfat=de gordura | nonfat=desnatado~ | skim=desnatado~ | lowfat=semidesnatado~ | cultured=fermentado~ | processed=processado~ | process=processado~ | spread=pasta:f | spreads=pasta:f
oil=óleo:m | oils=óleo:m | olive=azeitona:f | olives=azeitona:f | margarine=margarina:f | shortening=gordura vegetal:f | lard=banha:f | tallow=sebo:m | dressing=molho:m | dressings=molho:m
mayonnaise=maionese:f | sauce=molho:m | sauces=molho:m | gravy=molho:m | gravies=molho:m | soup=sopa:f | soups=sopa:f | broth=caldo:m | stock=caldo:m | bouillon=caldo:m | chowder=sopa cremosa:f | bisque=creme:m | stew=ensopado:m
condensed=condensado~ | vinegar=vinagre:m | mustard=mostarda:f | ketchup=ketchup:m | catsup=ketchup:m | relish=picles:m | pickles=picles:m | pickle=picles:m | salsa=molho mexicano:m | pesto=pesto:m
rice=arroz:m | wheat=trigo:m | oat=aveia:f | oats=aveia:f | oatmeal=aveia:f | corn=milho:m | barley=cevada:f | rye=centeio:m | millet=painço:m | sorghum=sorgo:m | quinoa=quinoa:f
buckwheat=trigo-sarraceno:m | amaranth=amaranto:m | bulgur=trigo para quibe:m | couscous=cuscuz marroquino:m | semolina=semolina:f | flour=farinha:f | flours=farinha:f | meal=farinha:f | cornmeal=fubá:m
bran=farelo:m | germ=gérmen:m | grain=grão:m | grains=grão:m | kernel=grão:m | kernels=grãos:m | starch=amido:m | cornstarch=amido de milho:m | tapioca=tapioca:f | arrowroot=araruta:f | masa=massa de milho:f
pasta=macarrão:m | noodles=macarrão:m | noodle=macarrão:m | macaroni=macarrão:m | spaghetti=espaguete:m | lasagna=lasanha:f | ravioli=ravióli:m | tortellini=capeletti:m | gnocchi=nhoque:m | vermicelli=aletria:f
ramen=lámen:m | bread=pão:m | breads=pão:m | roll=pão:m | rolls=pão:m | bun=pão:m | buns=pão:m | toast=torrada:f | crust=massa:f | dough=massa:f | batter=massa:f | crumbs=farinha de rosca:f | croutons=croutons:m
cake=bolo:m | cakes=bolo:m | pie=torta:f | pies=torta:f | tart=torta:f | pastry=massa folhada:f | pastries=doce de massa:m | doughnut=sonho:m | doughnuts=rosquinha:f | muffin=muffin:m | muffins=muffin:m
cookie=biscoito:m | cookies=biscoito:m | cracker=bolacha:f | crackers=bolacha:f | wafer=wafer:m | wafers=wafer:m | pretzel=pretzel:m | pretzels=pretzel:m | pancake=panqueca:f | pancakes=panqueca:f | waffle=waffle:m | waffles=waffle:m
cereal=cereal:m | cereals=cereal:m | granola=granola:f | flakes=flocos:m | flake=flocos:m | puffed=tufado~ | puffs=bolinhas:f | crisps=crocante:m | crisp=crocante | chips=chips:m | chip=chip:m | popcorn=pipoca:f
snack=salgadinho:m | snacks=salgadinho:m | candy=doce:m | candies=doce:m | chocolate=chocolate:m | cocoa=cacau:m | cacao=cacau:m | frosting=cobertura:f | frostings=cobertura:f | icing=cobertura:f | topping=cobertura:f | toppings=cobertura:f
filling=recheio:m | fillings=recheio:m | syrup=calda:f | syrups=calda:f | jam=geleia:f | jelly=geleia:f | preserves=geleia:f | gelatin=gelatina:f | marshmallow=marshmallow:m | caramel=caramelo:m | butterscotch=caramelo:m | nougat=torrone:m
sweetener=adoçante:m | sweeteners=adoçante:m | aspartame=aspartame:m | saccharin=sacarina:f | sucralose=sucralose:f | fructose=frutose:f | dextrose=dextrose:f | glucose=glicose:f | maltodextrin=maltodextrina:f
fruit=fruta:f | fruits=fruta:f | apple=maçã:f | apples=maçã:f | applesauce=purê de maçã:m | apricot=damasco:m | apricots=damasco:m | avocado=abacate:m | avocados=abacate:m | banana=banana:f | bananas=banana:f
blackberries=amora:f | blackberry=amora:f | blueberries=mirtilo:m | blueberry=mirtilo:m | cherries=cereja:f | cherry=cereja:f | cranberries=cranberry:m | cranberry=cranberry:m | currants=groselha:f | dates=tâmara:f | date=tâmara:f
figs=figo:m | fig=figo:m | grapefruit=toranja:f | grapes=uva:f | grape=uva:f | guava=goiaba:f | guavas=goiaba:f | kiwifruit=kiwi:m | kiwi=kiwi:m | lemon=limão-siciliano:m | lemons=limão-siciliano:m | lime=limão:m | limes=limão:m
mango=manga:f | mangos=manga:f | mangoes=manga:f | melon=melão:m | melons=melão:m | cantaloupe=melão cantalupo:m | honeydew=melão:m | watermelon=melancia:f | nectarines=nectarina:f | nectarine=nectarina:f
orange=laranja:f | oranges=laranja:f | tangerine=tangerina:f | tangerines=tangerina:f | mandarin=tangerina:f | papaya=mamão:m | papayas=mamão:m | passion=maracujá:m | passion-fruit=maracujá:m | peach=pêssego:m | peaches=pêssego:m
pear=pera:f | pears=pera:f | persimmons=caqui:m | persimmon=caqui:m | pineapple=abacaxi:m | plantain=banana-da-terra:f | plantains=banana-da-terra:f | plum=ameixa:f | plums=ameixa:f | pomegranate=romã:f | pomegranates=romã:f
prunes=ameixa-preta:f | prune=ameixa-preta:f | raisins=uva-passa:f | raisin=uva-passa:f | raspberries=framboesa:f | raspberry=framboesa:f | rhubarb=ruibarbo:m | strawberries=morango:m | strawberry=morango:m | tamarinds=tamarindo:m | tamarind=tamarindo:m
coconut=coco:m | acerola=acerola:f | breadfruit=fruta-pão:f | carambola=carambola:f | starfruit=carambola:f | cherimoya=cherimoia:f | durian=durian:m | feijoa=goiaba-serrana:f | jackfruit=jaca:f | litchis=lichia:f | litchi=lichia:f | lychee=lichia:f
loquats=nêspera:f | mamey=mamey:m | soursop=graviola:f | sapodilla=sapoti:m | sapote=sapota:f | longans=longan:m | gooseberries=groselha:f | elderberries=sabugueiro:m | mulberries=amora:f | quinces=marmelo:m | quince=marmelo:m
fruitcake=bolo de frutas:m | juice=suco:m | juices=suco:m | nectar=néctar:m | nectars=néctar:m | drink=bebida:f | drinks=bebida:f | beverage=bebida:f | beverages=bebida:f | punch=ponche:m | cocktail=coquetel:m | smoothie=vitamina:f
peel=casca:f | pulp=polpa:f | puree=purê:m | sauce=molho:m | zest=raspa:f | seed=semente:f | seeds=semente:f | pit=caroço:m | leaves=folhas:f | leaf=folha:f | stalks=talo:m | stems=talo:m | roots=raiz:f | root=raiz:f
vegetable=legume:m | vegetables=legumes:m | potato=batata:f | potatoes=batata:f | tomato=tomate:m | tomatoes=tomate:m | onion=cebola:f | onions=cebola:f | carrot=cenoura:f | carrots=cenoura:f | garlic=alho:m
lettuce=alface:f | spinach=espinafre:m | broccoli=brócolis:m | cauliflower=couve-flor:f | cabbage=repolho:m | kale=couve:f | collards=couve:f | chard=acelga:f | arugula=rúcula:f | watercress=agrião:m | endive=endívia:f
celery=salsão:m | cucumber=pepino:m | cucumbers=pepino:m | zucchini=abobrinha:f | squash=abóbora:f | pumpkin=abóbora:f | eggplant=berinjela:f | peppers=pimentão:m | pepper=pimenta:f | sweet pepper=pimentão:m
okra=quiabo:m | beets=beterraba:f | beet=beterraba:f | radishes=rabanete:m | radish=rabanete:m | turnips=nabo:m | turnip=nabo:m | parsnips=pastinaca:f | rutabagas=rutabaga:f | yam=inhame:m | yams=inhame:m | taro=taro:m
cassava=mandioca:f | yuca=mandioca:f | jicama=jícama:f | artichokes=alcachofra:f | artichoke=alcachofra:f | asparagus=aspargo:m | leeks=alho-poró:m | leek=alho-poró:m | shallots=chalota:f | scallions=cebolinha:f | chives=cebolinha:f
mushrooms=cogumelo:m | mushroom=cogumelo:m | shiitake=shiitake:m | portabella=portobello:m | oyster=ostra:f | enoki=enoki:m | sprouts=broto:m | sprouted=germinado~ | alfalfa=alfafa:f | bamboo=bambu:m | seaweed=alga:f | kelp=alga:f | spirulina=espirulina:f
peas=ervilha:f | pea=ervilha:f | beans=feijão:m | bean=feijão:m | lentils=lentilha:f | lentil=lentilha:f | soybeans=soja:f | soybean=soja:f | soy=soja:f | edamame=edamame:m | lupins=tremoço:m | hummus=homus:m | falafel=falafel:m
peanut=amendoim:m | peanuts=amendoim:m | nuts=castanha:f | nut=castanha:f | almonds=amêndoa:f | almond=amêndoa:f | cashew=castanha de caju:f | cashews=castanha de caju:f | brazilnuts=castanha-do-pará:f | walnuts=nozes:f | walnut=nozes:f
pecans=noz-pecã:f | pecan=noz-pecã:f | pistachio=pistache:m | pistachios=pistache:m | hazelnuts=avelã:f | hazelnut=avelã:f | filberts=avelã:f | macadamia=macadâmia:f | chestnuts=castanha portuguesa:f | pine=pinhão:m
sesame=gergelim:m | sunflower=girassol:m | flaxseed=linhaça:f | flax=linhaça:f | chia=chia:f | pumpkin=abóbora:f | poppy=papoula:f | hemp=cânhamo:m | tahini=tahine:m | butter=manteiga:f | paste=pasta:f
spices=especiaria:f | spice=especiaria:f | herbs=erva:f | herb=erva:f | basil=manjericão:m | oregano=orégano:m | parsley=salsa:f | cilantro=coentro:m | coriander=coentro:m | dill=endro:m | mint=hortelã:f | rosemary=alecrim:m | thyme=tomilho:m | sage=sálvia:f
cinnamon=canela:f | clove=cravo:m | cloves=cravo:m | nutmeg=noz-moscada:f | ginger=gengibre:m | turmeric=cúrcuma:f | cumin=cominho:m | paprika=páprica:f | curry=curry:m | chili=pimenta:f | cayenne=pimenta-caiena:f | anise=anis:m | fennel=erva-doce:f
saffron=açafrão:m | vanilla=baunilha:f | bay=louro:m | celery=salsão:m | caraway=alcaravia:f | cardamom=cardamomo:m | mace=macis:m | marjoram=manjerona:f | savory=segurelha:f | tarragon=estragão:m | allspice=pimenta-da-jamaica:f
yeast=fermento:m | baking=- | soda=bicarbonato:m | water=água:f | tea=chá:m | coffee=café:m | coffees=café:m | beer=cerveja:f | wine=vinho:m | wines=vinho:m | liqueur=licor:m | liqueurs=licor:m | whiskey=uísque:m | whisky=uísque:m
vodka=vodca:f | rum=rum:m | gin=gim:m | brandy=conhaque:m | tequila=tequila:f | sake=saquê:m | champagne=espumante:m | martini=martíni:m | margarita=margarita:f | alcohol=álcool:m | alcoholic=alcoólico~ | nonalcoholic=sem álcool | decaffeinated=descafeinado~
carbonated=gaseificado~ | bottled=engarrafado~ | tap=da torneira | mineral=mineral | sparkling=com gás | still=sem gás | caffeine=cafeína:f | lemonade=limonada:f | eggnog=gemada:f | chocolate-flavor=sabor chocolate | flavored=aromatizado~
sandwich=sanduíche:m | sandwiches=sanduíche:m | burrito=burrito:m | burritos=burrito:m | taco=taco:m | tacos=taco:m | tortilla=tortilha:f | tortillas=tortilha:f | pizza=pizza:f | lasagne=lasanha:f | enchilada=enchilada:f | chili=chili:m
dinner=refeição:f | entree=prato:m | entrees=prato:m | dish=prato:m | salad=salada:f | salads=salada:f | stuffing=farofa:f | dumplings=bolinho:m | dumpling=bolinho:m | egg roll=rolinho primavera:m | wonton=wonton:m | sushi=sushi:m
pot=- | potpie=torta salgada:f | casserole=gratinado:m | quiche=quiche:f | souffle=suflê:m | fritters=bolinho frito:m | croquettes=croquete:m | hash=picadinho:m | gratin=gratinado~ | scalloped=gratinado~ | au=- | creamed=ao creme
supplement=suplemento:m | isolate=isolado:m | concentrate=concentrado:m | shake=shake:m | shakes=shake:m | bar=barra:f | energy=energético~ | sports=esportivo~ | replacement=substituto:m

table=de mesa | fluid=fluido~ | winter=de inverno | summer=de verão | sulfured=com sulfito | rotisserie=de padaria | brewed=coado~ | breakfast=café da manhã:m | tub=em pote | cottonseed=semente de algodão:f
microwave=micro-ondas:m | uncoated=sem cobertura | meatless=sem carne | extra=extra | pods=vagem:f | recipe=receita:f | degermed=degerminado~ | pickled=em conserva | broadbeans=fava:f | partially=parcialmente
skinless=sem pele | maple=bordo:m | barbecue=churrasco:m | vegetarian=vegetariano~ | hamburger=hambúrguer:m | malt=malte:m | multigrain=multigrãos | poultry=ave:f | sockeye=sockeye | coho=coho | chinook=chinook | chum=chum
extract=extrato:m | lotus=lótus:m | granules=grânulos | chicory=chicória:f | seasoned=temperado~ | safflower=cártamo:m | creme=creme:m | coating=cobertura:f | flan=flan:m | removed=removido~ | cholesterol=colesterol:m
potassium=potássio:m | carob=alfarroba:f | home=caseiro~ | rinsed=enxaguado~ | seasoning=tempero:m | parboiled=parboilizado~ | precooked=pré-cozido~ | stabilized=estabilizado~ | duckling=pato:m | minestrone=minestrone:m
citrus=cítrico~ | bass=robalo:m | pike=lúcio:m | sulfate=sulfato:m | vienna=viena | matzo=matzá:m | leavened=fermentado~ | melba=melba | equal=igual | polish=polonês/polonesa | rainbow=arco-íris | adzuki=azuki
popped=estourado~ | nacho=nacho | squares=quadradinhos | canola=canola:f | tropical=tropical | leafy=folhoso~ | kohlrabi=couve-rábano:f | wasabi=wasabi:m | whipped=batido~ | dandelion=dente-de-leão:m | chayote=chuchu:m
celeriac=aipo-rábano:m | roast=assado~ | cubes=em cubos | chunk=em pedaços | chunks=em pedaços | frying=para fritura | pigeonpeas=feijão-guandu:m | pigeon=pombo:m | valencia=valência | virginia=virgínia | defatted=desengordurado~
sugared=açucarado~ | sturgeon=esturjão:m | whitefish=peixe-branco:m | shortbread=biscoito amanteigado:m | dutch=holandês/holandesa | deep=- | packaged=embalado~ | pectin=pectina:f | candied=cristalizado~ | unbaked=cru/crua
fondant=fondant:m | coleslaw=salada de repolho:f | pimento=pimentão:m | chile=pimenta:f | mousse=mousse:f | soba=soba:m | somen=somen:m | hominy=canjica:f | spelt=espelta:f | agar=ágar:m | granulated=granulado~
sundae=sundae:m | packed=embalado~ | waterchestnuts=castanha-d'água:f | serrano=serrano | jalapeno=jalapeño | hungarian=húngaro~ | ancho=ancho | pasilla=pasilla | turnover=folhado:m | crumb=farelo:m | loaf=pão:m | pound=inglês/inglesa
`;
