import './style.css';
import { Game } from './game';
import { Input } from './input';
import { Renderer } from './render';
import { UI } from './ui';
import { HostNet, ClientNet, newCode } from './net';
import { DEFAULT_NAMES, DEFAULT_LOOK_ELE, DEFAULT_LOOK_ELA } from './story';

const app = document.getElementById('app')!;
const root0 = document.createElement('div'); app.appendChild(root0);
const ui0 = new UI(root0);
let input0 = new Input('all', 0, root0);
const game = new Game();
const views: { ui: UI; r: Renderer }[] = [{ ui: ui0, r: new Renderer(ui0.view, root0) }];
let inputs: Input[] = [input0];
let host: HostNet | null = null;
(window as any).__g = game;
ui0.onClosed = () => input0.endFrame();

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    if (game.started) { game.update(dt); host?.tick(dt); }
    else { input0.update(); ui0.nav(input0); }
    if (game.started && game.seats.length) game.seats.forEach((s, i) => { const v = views[i]; if (!v) return; game.useSeat(s); v.r.render(game); });
    else views[0].r.render(game);
    if (game.seats.length) game.useSeat(game.seats[0]);
  } catch (e) { console.error(e); }
  for (const i of inputs) i.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const wake = () => game.audio.start();
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
addEventListener('gamepadconnected', wake);

function seatUp(who: 'ele' | 'ela', ui: UI, input: Input) {
  const s = game.addSeat(who, input, ui); ui.setQuit(() => s.mini?.finish()); return s;
}
async function newOrLoad(ui: UI): Promise<'new' | 'load'> {
  if (!Game.hasSave()) return 'new';
  const c = await ui.choice('Qual história?', ['Continuar a salva', 'Começar uma nova']);
  return c === 0 ? 'load' : 'new';
}
async function startStory(kind: 'new' | 'load') {
  for (const v of views) v.ui.fade(true, 0);
  if (kind === 'load' && game.load()) {
    game.started = true; game.toastAll(`Bem-vindos de volta, ${game.names.ele} e ${game.names.ela}!`);
    await game.fadeAll(false, 800); return;
  }
  const names = { ...DEFAULT_NAMES }; const looks = { ele: { ...DEFAULT_LOOK_ELE }, ela: { ...DEFAULT_LOOK_ELA } };
  for (const v of views) v.ui.fade(false, 0);
  await ui0.creator(names, looks);
  for (const v of views) v.ui.fade(true, 0);
  game.newGame(names, looks); game.started = true;
  await game.intro();
}

async function boot() {
  document.getElementById('boot')?.remove();
  const opts: [string, string][] = [];
  if (Game.hasSave()) opts.push(['load', 'Continuar']);
  opts.push(['new', 'Nova história'], ['split', 'Tela dividida (2 controles)'], ['host', 'Co-op online: hospedar'], ['join', 'Co-op online: entrar com código']);
  const pick = await ui0.title(opts);

  if (pick === 'load' || pick === 'new') { seatUp('ele', ui0, input0); return startStory(pick); }

  if (pick === 'split') {
    const kind = await newOrLoad(ui0);
    app.classList.add('split');
    const root1 = document.createElement('div'); app.appendChild(root1);
    const ui1 = new UI(root1);
    const inA = new Input('a', 0, null), inB = new Input('b', 1, null);
    inputs = [input0, inA, inB];
    ui0.onClosed = () => inA.endFrame(); ui1.onClosed = () => inB.endFrame();
    views.push({ ui: ui1, r: new Renderer(ui1.view, root1) });
    input0 = inA;
    game.mode = 'split'; seatUp('ele', ui0, inA); seatUp('ela', ui1, inB);
    await ui1.info('<b>Jogador 2</b><br>Setas + Enter (ação), Ponto (ferramenta), Shift direito (correr), Vírgula (itens), Backspace (menu)<br>ou o <b>controle 2</b>.', 'Pronto!');
    await ui0.info('<b>Jogador 1</b><br>WASD + Espaço/E (ação), F (ferramenta), Shift (correr), Q/1-9 (itens), Esc (menu)<br>ou o <b>controle 1</b>.', 'Pronto!');
    return startStory(kind);
  }

  if (pick === 'host') {
    const kind = await newOrLoad(ui0);
    const code = newCode(); game.netCode = code;
    seatUp('ele', ui0, input0);
    host = new HostNet(game, code, st => { if (st.startsWith('erro')) ui0.toast('Co-op: ' + st + '. Tente recarregar.'); });
    await startStory(kind);
    await ui0.info(`<div class="code">Código do co-op:<br><b class="bigcode">${code}</b></div><p class="small">Passe esse código para quem vai jogar com você. Ele(a) escolhe <b>Co-op online: entrar com código</b>. Você joga com ${game.names.ele}; o convidado joga com ${game.names.ela}. O código fica no menu ☰.</p>`, 'Bora!');
    return;
  }

  if (pick === 'join') {
    const code = await ui0.ask('Código do anfitrião', 'ex: K7Q2M');
    if (!code) return location.reload();
    game.mode = 'client'; game.netCode = code;
    seatUp('ela', ui0, input0);
    const wait = ui0.status('Conectando ao anfitrião…');
    new ClientNet(game, ui0, input0, code, () => { wait.close(); ui0.fade(false, 600); ui0.toast(`Conectado! Você é ${game.names.ela}.`); }, why => {
      wait.close(); ui0.info(`Não deu pra conectar (${why}). Confira o código e se o anfitrião está com o jogo aberto.`, 'Voltar').then(() => location.reload());
    });
  }
}
boot();
