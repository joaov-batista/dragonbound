// =====================================================================
//  NOSSA HISTÓRIA: tudo que é "a história de vocês" mora neste arquivo.
//  Troque os textos entre [colchetes] pelos momentos reais do casal.
//  {ele} e {ela} viram os nomes escolhidos na tela inicial.
// =====================================================================

export const TITLE = 'Nós Dois';
export const SUBTITLE = 'uma história de amor em Salvador';

export interface Look { skin: number; hair: number; hairStyle: number; outfit: number; dress?: boolean; board?: number; board2?: number; necklace?: boolean; surfSuit?: number }
export const DEFAULT_NAMES = { ele: 'João', ela: 'Kessia' };
export const DEFAULT_LOOK_ELE: Look = { skin: 0, hair: 1, hairStyle: 0, outfit: 0, board: 1, board2: 0 }; // branco, corte social
// cabelos que cada um pode usar na loja Surfistas de Cristo
export const HAIR_OPTIONS = { ele: [0], ela: [4, 3] };
export const DEFAULT_LOOK_ELA: Look = { skin: 4, hair: 0, hairStyle: 4, outfit: 3, dress: true, board: 2, necklace: true }; // neguinha, tranças (ou liso curto)

export type Step =
  | { say: string; t: string }
  | { think: string }
  | { move: string; to: [number, number] }
  | { face: string; dir: 'up' | 'down' | 'left' | 'right' }
  | { emote: string; e: 'heart' | 'note' | 'dots' | 'surprise' | 'sweat' | 'angry' }
  | { cam: [number, number] }
  | { wait: number }
  | { title: string; sub?: string }
  | { boss: true };                                 // começa a luta contra a Imoralidade

export interface Memory {
  id: string; title: string; love: number; where: string; flashback: boolean; hint: string;
  night?: boolean; sunset?: boolean; morning?: boolean; fullmoon?: boolean; at16?: boolean;
  stage: { ele: [number, number]; ela: [number, number] };
  steps: Step[];
}

// Áreas (em tiles) onde cada memória acontece
export const PLACES: Record<string, { x: number; y: number; w: number; h: number; name: string }> = {
  surfhouse: { x: 99, y: 30, w: 14, h: 8, name: 'Surfistas de Cristo' },
  porto: { x: 18, y: 33, w: 13, h: 8, name: 'Porto da Barra' },
  flamengo: { x: 96, y: 40, w: 44, h: 8, name: 'Praia do Flamengo' },
  ponto: { x: 108, y: 38, w: 9, h: 5, name: 'Ponto de ônibus da orla' },
  parque: { x: 70, y: 20, w: 8, h: 14, name: 'Parque de Pituaçu' },
  pedras: { x: 0, y: 37, w: 8, h: 9, name: 'Praia das pedras do Farol' },
  pib: { x: 36, y: 18, w: 13, h: 8, name: 'PIB do Brasil' },
};

// Capítulo 1 abre o jogo
export const INTRO: Step[] = [
  { title: 'Capítulo 1', sub: 'O metido' },
  { cam: [106, 34] },
  { think: 'Salvador. A gente se conheceu no Surfistas de Cristo.' },
  { move: 'ela', to: [107, 33] },
  { say: 'ele', t: 'E aí! Você é nova aqui? Prazer, {ele}.' },
  { face: 'ela', dir: 'left' },
  { say: 'ela', t: 'Hm. Prazer.' },
  { emote: 'ela', e: 'angry' },
  { think: 'Ela me achava metido. E não fazia questão nenhuma de esconder.' },
  { say: 'ela', t: '(Esse aí se acha...)' },
  { emote: 'ele', e: 'sweat' },
  { think: 'Mas Deus escreve certo por ondas tortas.' },
];

export const MEMORIES: Memory[] = [
  {
    id: 'colar', title: 'Capítulo 2: O colar de prancha', love: 1, where: 'surfhouse', flashback: false,
    hint: 'Com 1 coração, voltem juntos à Surfistas de Cristo.',
    stage: { ele: [104, 33], ela: [107, 33] },
    steps: [
      { title: 'Capítulo 2', sub: 'O colar de prancha' },
      { face: 'ele', dir: 'right' }, { face: 'ela', dir: 'left' },
      { say: 'ele', t: 'Que colar é esse? Uma pranchinha? Vai surfar no pescoço, é?' },
      { emote: 'ela', e: 'angry' },
      { say: 'ela', t: 'É lindo, tá? Você que não tem um.' },
      { say: 'ele', t: 'Hahaha, tô zoando! Combina com você.' },
      { emote: 'ela', e: 'dots' },
      { think: 'Era só uma brincadeira boba. Mas ela não esqueceu.' },
    ],
  },
  {
    id: 'presente', title: 'Capítulo 3: O presente da Barra', love: 2, where: 'porto', flashback: false,
    hint: 'Com 2 corações, vão juntos ao Porto da Barra.',
    stage: { ele: [23, 37], ela: [28, 37] },
    steps: [
      { title: 'Capítulo 3', sub: 'O presente da Barra' },
      { think: 'Um tempo depois, ela foi até a Barra atrás de um colar igual ao dela.' },
      { move: 'ela', to: [24, 37] }, { face: 'ele', dir: 'right' }, { face: 'ela', dir: 'left' },
      { say: 'ela', t: 'Toma. Achei aqui na Barra. Agora você para de zoar o meu.' },
      { emote: 'ele', e: 'surprise' },
      { say: 'ele', t: 'Você... comprou pra mim?' },
      { say: 'ela', t: 'Não se acha não, viu? Hehe.' },
      { emote: 'ele', e: 'heart' },
      { think: 'A partir daí, a gente começou a conversar de verdade.' },
    ],
  },
  {
    id: 'atrasada', title: 'Capítulo 4: A atrasada', love: 3, where: 'flamengo', flashback: false, morning: true,
    hint: 'Com 3 corações, vão de manhã (até as 10h) à Praia do Flamengo, na aula coletiva.',
    stage: { ele: [117, 44], ela: [131, 42] },
    steps: [
      { title: 'Capítulo 4', sub: 'A atrasada' },
      { say: 'leo', t: 'Bom dia, galera! Aula coletiva começando! Todo mundo aquecendo!' },
      { think: 'Todo mundo na areia. Faltava uma pessoa.' },
      { say: 'ela', t: 'ESPERAAAA! CHEGUEEEEI! NÃO COMEÇA SEM MIM!' },
      { move: 'ela', to: [119, 44] },
      { face: 'ele', dir: 'right' },
      { emote: 'ele', e: 'surprise' },
      { say: 'ela', t: '(ofegante) O ônibus... demorou... ufa!' },
      { emote: 'ele', e: 'heart' },
      { think: 'Ela chegou atrasada, gritando e correndo. E foi ali, naquela hora, que eu me apaixonei.' },
    ],
  },
  {
    id: 'ponto', title: 'Capítulo 5: O ponto de ônibus', love: 4, where: 'ponto', flashback: false, night: true,
    hint: 'Com 4 corações, à noite, vão ao ponto de ônibus da orla do Flamengo.',
    stage: { ele: [110, 42], ela: [111, 42] },
    steps: [
      { title: 'Capítulo 5', sub: 'O ponto de ônibus' },
      { face: 'ele', dir: 'down' }, { face: 'ela', dir: 'down' },
      { think: 'A gente sentava no chão da orla, esperando o ônibus dela.' },
      { say: 'ela', t: 'Lá vem o meu ônibus...' },
      { say: 'ele', t: 'Deixa passar esse. Pega o próximo.' },
      { emote: 'ela', e: 'note' },
      { wait: 1 },
      { say: 'ela', t: 'Você disse isso nos últimos três.' },
      { say: 'ele', t: 'E vou dizer no quarto também.' },
      { emote: 'ela', e: 'heart' },
      { think: 'Ficávamos até tarde. Só pra poder conversar mais um pouquinho.' },
    ],
  },
  {
    id: 'namoro', title: 'Capítulo 6: Noite de lua cheia', love: 6, where: 'flamengo', flashback: false, night: true, fullmoon: true,
    hint: 'Com 6 corações, numa NOITE DE LUA CHEIA, vão à praia do Flamengo. (A lua cheia vem a cada 10 dias; veja o relógio)',
    stage: { ele: [118, 45], ela: [120, 45] },
    steps: [
      { title: 'Capítulo 6', sub: 'Noite de lua cheia' },
      { think: 'A lua estava enorme sobre o mar. Eu já sabia o que ia dizer.' },
      { move: 'ela', to: [119, 45] }, { face: 'ele', dir: 'right' }, { face: 'ela', dir: 'left' },
      { say: 'ele', t: 'Kessia... olha essa lua. Eu esperei uma noite assim pra te perguntar.' },
      { emote: 'ela', e: 'surprise' },
      { say: 'ele', t: 'Quer namorar comigo?' },
      { wait: 0.8 },
      { say: 'ela', t: 'O metido teve coragem, hein? ...Quero. Quero muito.' },
      { emote: 'ela', e: 'heart' }, { emote: 'ele', e: 'heart' },
    ],
  },
  {
    id: 'luta', title: 'Capítulo 7: Contra a Imoralidade', love: 7, where: 'parque', flashback: false, night: true,
    hint: 'Namorando e com 7 corações, voltem ao Parque de Pituaçu à noite.',
    stage: { ele: [73, 28], ela: [75, 28] },
    steps: [
      { title: 'Capítulo 7', sub: 'Contra a Imoralidade' },
      { emote: 'ela', e: 'surprise' },
      { say: 'ela', t: 'Você sentiu isso? Tem alguma coisa errada no parque.' },
      { say: 'ele', t: 'Fica do meu lado. A gente enfrenta junto.' },
      { boss: true },
      { say: 'ela', t: 'A gente venceu... juntos.' },
      { say: 'ele', t: 'Juntos e de mãos dadas. Sempre.' },
      { emote: 'ela', e: 'heart' },
    ],
  },
  {
    id: 'pedido', title: 'Capítulo 8: O pedido', love: 8, where: 'pedras', flashback: false, at16: true,
    hint: 'Com 8 corações e a aliança do Mercadinho, estejam às 16h na praia das pedras ao lado do Farol da Barra.',
    stage: { ele: [2, 43], ela: [4, 44] },
    steps: [
      { title: 'Capítulo 8', sub: 'O pedido' },
      { think: '16h. A praia das pedras, do lado do Farol da Barra.' },
      { move: 'ela', to: [3, 43] }, { face: 'ele', dir: 'right' }, { face: 'ela', dir: 'left' },
      { say: 'ele', t: 'Lembra do metido do Surfistas de Cristo?' },
      { say: 'ela', t: 'Como esquecer? Hehe.' },
      { say: 'ele', t: 'Ele quer passar o resto da vida com você. Casa comigo?' },
      { emote: 'ela', e: 'surprise' }, { wait: 0.6 },
      { say: 'ela', t: 'Sim! Mil vezes sim!' },
      { emote: 'ela', e: 'heart' }, { emote: 'ele', e: 'heart' },
    ],
  },
  {
    id: 'casamento', title: 'Capítulo 9: Para sempre', love: 10, where: 'pib', flashback: false,
    hint: 'Noivos e com 10 corações, vão à PIB do Brasil.',
    stage: { ele: [41, 20], ela: [43, 20] },
    steps: [
      { title: 'Capítulo 9', sub: 'Para sempre' },
      { face: 'ele', dir: 'up' }, { face: 'ela', dir: 'up' },
      { think: '[Escreva aqui os votos de vocês.]' },
      { say: 'ele', t: 'Prometo te amar na onda boa e no mar revolto.' },
      { say: 'ela', t: 'E eu prometo remar do seu lado, todo dia, pra sempre.' },
      { emote: 'ela', e: 'heart' }, { emote: 'ele', e: 'heart' },
      { think: 'E o Surfistas de Cristo, onde tudo começou, virou o nosso lar.' },
    ],
  },
];

// Falas carinhosas quando um conversa com o outro. Coloque apelidos e piadas internas aqui.
// Falas por fase: antes do namoro ela acha ele metido.
export const LINES = {
  ele: {
    early: ['Bonito esse colar de pranchinha, hein? Hehe.', 'Bom dia, raio de sol!', 'Vai pegar onda hoje?', 'Bora tomar um açaí depois da aula?'],
    friends: ['Chegou gritando de novo hoje?', 'Te espero no ponto mais tarde?', 'Tô usando o colar que você me deu, viu?', 'Sobe na garupa que eu te levo!'],
    dating: ['Já te disse que você fica linda com cabelo molhado de mar?', 'Você é minha onda perfeita.', 'Obrigado por cuidar de mim.', 'Bora pro ponto deixar uns três ônibus passarem?'],
  },
  ela: {
    early: ['Hm. Oi.', 'Lá vem o metido...', 'Tá olhando o quê? Hehe.', 'Vai zoar meu colar de novo, é?'],
    friends: ['Chegou cedo hoje, hein?', 'Bora ficar no ponto conversando de novo?', 'Ainda tá usando o colar que eu te dei? 👀', 'Me dá uma carona na bike?'],
    dating: ['Te amo, metido.', 'Me leva na garupa até a Barra?', 'Eu oro por você todo dia, sabia?', 'Você é meu porto seguro.'],
  },
};


// Presentes: o que cada um ama / gosta / não curte
export const GIFTS = {
  ela: { loves: ['flor', 'chocolate', 'acai', 'rosa'], likes: ['concha', 'morango', 'coco'], dislikes: ['mato', 'pedra'] },
  ele: { loves: ['acaraje', 'acai', 'coco'], likes: ['chocolate', 'peixe', 'tomate'], dislikes: ['mato', 'flor'] },
};

// Inimigos: a imoralidade e as tentações da cidade (só aparecem à noite)
export const FOES = ['Mentira', 'Inveja', 'Orgulho', 'Preguiça', 'Ganância', 'Vaidade', 'Ira', 'Fofoca'];
