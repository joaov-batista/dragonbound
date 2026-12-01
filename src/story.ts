// =====================================================================
//  NOSSA HISTÓRIA: tudo que é "a história de vocês" mora neste arquivo.
//  Troque os textos entre [colchetes] pelos momentos reais do casal.
//  {ele} e {ela} viram os nomes escolhidos na tela inicial.
// =====================================================================

export const TITLE = 'Nós Dois';
export const SUBTITLE = 'uma história de amor em Salvador';

export interface Look { skin: number; hair: number; hairStyle: number; outfit: number; dress?: boolean; board?: number; board2?: number }
export const DEFAULT_NAMES = { ele: 'João', ela: 'Kessia' };
export const DEFAULT_LOOK_ELE: Look = { skin: 0, hair: 1, hairStyle: 0, outfit: 0, board: 1, board2: 0 }; // branco, corte social
// cabelos que cada um pode usar na loja Surfistas de Cristo
export const HAIR_OPTIONS = { ele: [0], ela: [4, 3] };
export const DEFAULT_LOOK_ELA: Look = { skin: 4, hair: 0, hairStyle: 4, outfit: 3, dress: true, board: 2 }; // neguinha, tranças (ou liso curto)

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
  night?: boolean; sunset?: boolean;
  stage: { ele: [number, number]; ela: [number, number] };
  steps: Step[];
}

// Áreas (em tiles) onde cada memória acontece
export const PLACES: Record<string, { x: number; y: number; w: number; h: number; name: string }> = {
  pib: { x: 36, y: 18, w: 13, h: 8, name: 'PIB do Brasil' },
  farol: { x: 5, y: 40, w: 12, h: 6, name: 'Farol da Barra' },
  parque: { x: 70, y: 20, w: 8, h: 14, name: 'Parque de Pituaçu' },
  flamengo: { x: 112, y: 40, w: 16, h: 6, name: 'Praia do Flamengo' },
  pituacu: { x: 56, y: 37, w: 30, h: 7, name: 'Praia de Pituaçu' },
  porto: { x: 18, y: 34, w: 13, h: 6, name: 'Porto da Barra' },
};

export const INTRO: Step[] = [
  { title: 'Salvador, Bahia', sub: 'onde o sol nasce no mar' },
  { cam: [106, 34] },
  { think: 'Na Praia do Flamengo fica a Surfistas de Cristo: a casa, a loja e o coração de tudo.' },
  { think: '[Escreva aqui como começa a história de vocês: quem eram, o que faziam, como era a vida antes.]' },
  { say: 'ela', t: 'Acordou, dorminhoco? O mar tá lindo hoje.' },
  { say: 'ele', t: 'Bora pegar onda antes do sol esquentar?' },
  { emote: 'ela', e: 'heart' },
  { think: 'Cuidem um do outro, do corpo e do coração. E não deixem a escuridão da cidade apagar a luz de vocês.' },
];

export const MEMORIES: Memory[] = [
  {
    id: 'pib', title: 'Capítulo 1: Onde tudo começou', love: 0, where: 'pib', flashback: true,
    hint: 'Vão juntos até a PIB do Brasil.',
    stage: { ele: [40, 22], ela: [45, 21] },
    steps: [
      { title: 'Capítulo 1', sub: 'Onde tudo começou' },
      { think: '[Como vocês se conheceram? Foi na igreja? Conte aqui.]' },
      { move: 'ela', to: [42, 22] }, { face: 'ele', dir: 'right' }, { face: 'ela', dir: 'left' },
      { emote: 'ele', e: 'surprise' },
      { say: 'ela', t: 'Oi! Você é novo por aqui?' },
      { say: 'ele', t: 'Sou... e acho que vou começar a vir sempre.' },
      { emote: 'ela', e: 'note' },
    ],
  },
  {
    id: 'farol', title: 'Capítulo 2: Pôr do sol no Farol', love: 2, where: 'farol', flashback: true, sunset: true,
    hint: 'Com 2 corações, vão ao Farol da Barra.',
    stage: { ele: [12, 42], ela: [14, 42] },
    steps: [
      { title: 'Capítulo 2', sub: 'Pôr do sol no Farol' },
      { think: '[O primeiro encontro de vocês. Onde foi? O que conversaram?]' },
      { move: 'ela', to: [13, 42] },
      { say: 'ela', t: 'Todo mundo aplaude o pôr do sol aqui. Sabia?' },
      { say: 'ele', t: 'Eu tô aplaudindo outra coisa.' },
      { emote: 'ela', e: 'heart' },
    ],
  },
  {
    id: 'parque', title: 'Capítulo 3: Caminhada no Parque', love: 4, where: 'parque', flashback: true,
    hint: 'Com 4 corações, caminhem no Parque de Pituaçu.',
    stage: { ele: [73, 30], ela: [75, 30] },
    steps: [
      { title: 'Capítulo 3', sub: 'Caminhada no Parque' },
      { think: '[Uma conversa marcante. Um passeio, um sonho que vocês dividiram.]' },
      { move: 'ele', to: [74, 23] }, { move: 'ela', to: [75, 23] },
      { say: 'ela', t: 'Quando eu tô com você até o calor de Salvador fica bom.' },
      { say: 'ele', t: 'Isso é porque você ainda não viu eu suado de bike.' },
      { emote: 'ela', e: 'note' },
    ],
  },
  {
    id: 'surf', title: 'Capítulo 4: A primeira onda juntos', love: 5, where: 'flamengo', flashback: false,
    hint: 'Com 5 corações, vão à Praia do Flamengo.',
    stage: { ele: [118, 43], ela: [120, 43] },
    steps: [
      { title: 'Capítulo 4', sub: 'A primeira onda juntos' },
      { think: '[Como o surf entrou na vida de vocês?]' },
      { say: 'ela', t: 'Promete que não vai rir se eu cair?' },
      { say: 'ele', t: 'Prometo cair junto.' },
      { emote: 'ele', e: 'heart' },
    ],
  },
  {
    id: 'luta', title: 'Capítulo 5: Contra a Imoralidade', love: 6, where: 'parque', flashback: false, night: true,
    hint: 'Com 6 corações, voltem ao Parque de Pituaçu à noite.',
    stage: { ele: [73, 28], ela: [75, 28] },
    steps: [
      { title: 'Capítulo 5', sub: 'Contra a Imoralidade' },
      { think: '[Um momento difícil que vocês enfrentaram e venceram juntos.]' },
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
    id: 'pedido', title: 'Capítulo 6: O pedido', love: 8, where: 'farol', flashback: false, sunset: true,
    hint: 'Com 8 corações e a aliança do Mercadinho, vão ao Farol da Barra.',
    stage: { ele: [12, 42], ela: [14, 42] },
    steps: [
      { title: 'Capítulo 6', sub: 'O pedido' },
      { think: '[Conte como foi o pedido de verdade.]' },
      { say: 'ele', t: 'Lembra do nosso primeiro pôr do sol aqui?' },
      { say: 'ela', t: 'Como eu ia esquecer?' },
      { say: 'ele', t: 'Então quero que esse seja o segundo dia mais importante. Casa comigo?' },
      { emote: 'ela', e: 'surprise' }, { wait: 0.6 },
      { say: 'ela', t: 'Sim! Mil vezes sim!' },
      { emote: 'ela', e: 'heart' }, { emote: 'ele', e: 'heart' },
    ],
  },
  {
    id: 'casamento', title: 'Capítulo 7: Para sempre', love: 10, where: 'pib', flashback: false,
    hint: 'Depois do pedido, cheguem a 10 corações e vão à PIB do Brasil.',
    stage: { ele: [41, 20], ela: [43, 20] },
    steps: [
      { title: 'Capítulo 7', sub: 'Para sempre' },
      { face: 'ele', dir: 'up' }, { face: 'ela', dir: 'up' },
      { think: '[O grande dia. Escreva aqui os votos de vocês.]' },
      { say: 'ele', t: 'Prometo te amar na onda boa e no mar revolto.' },
      { say: 'ela', t: 'E eu prometo remar do seu lado, todo dia, pra sempre.' },
      { emote: 'ela', e: 'heart' }, { emote: 'ele', e: 'heart' },
      { think: 'E a Surfistas de Cristo virou o nosso lar.' },
    ],
  },
];

// Falas carinhosas quando um conversa com o outro. Coloque apelidos e piadas internas aqui.
export const LINES = {
  ele: ['Já te disse que você fica linda com cabelo molhado de mar?', 'Bora tomar um açaí depois?', 'Você é minha onda perfeita.', 'Obrigado por cuidar de mim.'],
  ela: ['Você tá queimado de sol, amor. Passa protetor!', 'Me leva no Farol hoje?', 'Eu oro por você todo dia, sabia?', 'Você é meu porto seguro.'],
};

// Presentes: o que cada um ama / gosta / não curte
export const GIFTS = {
  ela: { loves: ['flor', 'chocolate', 'acai', 'rosa'], likes: ['concha', 'morango', 'coco'], dislikes: ['mato', 'pedra'] },
  ele: { loves: ['acaraje', 'acai', 'coco'], likes: ['chocolate', 'peixe', 'tomate'], dislikes: ['mato', 'flor'] },
};

// Inimigos: a imoralidade e as tentações da cidade (só aparecem à noite)
export const FOES = ['Mentira', 'Inveja', 'Orgulho', 'Preguiça', 'Ganância', 'Vaidade', 'Ira', 'Fofoca'];
