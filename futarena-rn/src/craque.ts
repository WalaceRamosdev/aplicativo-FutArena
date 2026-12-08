// Motor do Modo Craque: a partida corre minuto a minuto e para nos lances
// decisivos, onde o resultado depende do toque do jogador.
// Regra de ouro: o toque pesa mais que a força do time (OVR), mas a força ainda conta.

export type Tactic = 'ataque' | 'equilibrado' | 'retranca';

export interface TacticDef {
  id: Tactic;
  label: string;
  hint: string;
  attack: number; // multiplica as chances do jogador
  exposure: number; // multiplica as chances do rival
  drain: number; // fôlego gasto por minuto
  possession: number; // ajuste na posse de bola
}

export const TACTICS: Record<Tactic, TacticDef> = {
  ataque: { id: 'ataque', label: 'ATAQUE TOTAL', hint: 'Mais chances, defesa exposta, cansa rápido', attack: 1.5, exposure: 1.3, drain: 1.15, possession: 8 },
  equilibrado: { id: 'equilibrado', label: 'EQUILIBRADO', hint: 'Jogo controlado', attack: 1, exposure: 1, drain: 0.75, possession: 0 },
  retranca: { id: 'retranca', label: 'RETRANCA', hint: 'Fecha a defesa, ataca pouco', attack: 0.6, exposure: 0.55, drain: 0.5, possession: -12 },
};

export type CardId = 'muralha' | 'chute_longe' | 'torcida';

export interface CardDef {
  id: CardId;
  icon: string;
  title: string;
  description: string;
}

export const CARDS: CardDef[] = [
  { id: 'muralha', icon: '🧱', title: 'Muralha', description: 'Anula o próximo ataque do rival.' },
  { id: 'chute_longe', icon: '🚀', title: 'Chute de longe', description: 'Cria uma chance de gol na hora.' },
  { id: 'torcida', icon: '📣', title: 'Grito da torcida', description: '10 minutos de pressão total sem cansar.' },
];

// Lances em que o jogador ataca e em que o jogador defende
export type AttackKind = 'cara_a_cara' | 'contra_ataque' | 'falta' | 'penalti_favor' | 'chute_longe';
export type DefenseKind = 'desarme' | 'goleiro' | 'penalti_contra';
export type MomentKind = AttackKind | DefenseKind;

export function isAttack(kind: MomentKind): kind is AttackKind {
  return kind === 'cara_a_cara' || kind === 'contra_ataque' || kind === 'falta' || kind === 'penalti_favor' || kind === 'chute_longe';
}

export const MOMENT_TITLE: Record<MomentKind, string> = {
  cara_a_cara: 'CARA A CARA!',
  contra_ataque: 'CONTRA-ATAQUE!',
  falta: 'FALTA PERIGOSA!',
  penalti_favor: 'PÊNALTI A FAVOR!',
  chute_longe: 'CHUTE DE LONGE!',
  desarme: 'O RIVAL VEM AÍ!',
  goleiro: 'SAIU NA CARA DO GOL!',
  penalti_contra: 'PÊNALTI CONTRA!',
};

export const MOMENT_HINT: Record<MomentKind, string> = {
  cara_a_cara: 'Toque quando a bola estiver na faixa verde para finalizar.',
  contra_ataque: 'Escolha a jogada e acerte o tempo.',
  falta: 'Escolha o canto e acerte a força.',
  penalti_favor: 'Escolha o canto e acerte a força.',
  chute_longe: 'Toque na faixa verde para soltar a bomba.',
  desarme: 'Toque na faixa verde para dar o bote.',
  goleiro: 'Escolha para onde o goleiro pula.',
  penalti_contra: 'Escolha para onde o goleiro pula.',
};

function pickWeighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
}

export function pickAttackKind(): AttackKind {
  return pickWeighted<AttackKind>([
    ['cara_a_cara', 4],
    ['contra_ataque', 3],
    ['falta', 2],
    ['penalti_favor', 1],
  ]);
}

export function pickDefenseKind(): DefenseKind {
  return pickWeighted<DefenseKind>([
    ['desarme', 5],
    ['goleiro', 3.5],
    ['penalti_contra', 1.2],
  ]);
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Fôlego abaixo de 60 derruba o rendimento (até 40% com o time no chão)
export function staminaFactor(stamina: number) {
  return stamina >= 60 ? 1 : 0.6 + (stamina / 60) * 0.4;
}

// Chance por minuto de cada time criar uma jogada perigosa
export function chanceRates(opts: {
  edge: number; // OVR do jogador menos OVR do rival
  tactic: Tactic;
  oppTactic: Tactic;
  stamina: number;
  torcida: boolean;
}) {
  const e = clamp(opts.edge, -20, 20);
  const me = TACTICS[opts.tactic];
  const opp = TACTICS[opts.oppTactic];
  const user =
    0.05 * me.attack * opp.exposure * staminaFactor(opts.stamina) * (1 + e * 0.02) * (opts.torcida ? 1.6 : 1);
  const rival = 0.045 * me.exposure * opp.attack * (1 - e * 0.02) * (opts.stamina < 35 ? 1.2 : 1);
  return { user: clamp(user, 0.01, 0.2), rival: clamp(rival, 0.01, 0.2) };
}

// Chance criada mas resolvida sem lance interativo (limite de lances por jogo)
export function autoGoalChance(edge: number, forUser: boolean, stamina: number) {
  const e = clamp(edge, -20, 20) * (forUser ? 1 : -1);
  const base = 0.2 * (1 + e * 0.02);
  return clamp(forUser ? base * staminaFactor(stamina) : base, 0.05, 0.4);
}

// Tamanho da faixa verde da barra de tempo (0 a 1 do comprimento)
export function timingZone(kind: 'chute' | 'drible' | 'toque' | 'bote' | 'forca', edge: number, stamina: number) {
  const base = { chute: 0.2, drible: 0.13, toque: 0.3, bote: 0.18, forca: 0.24 }[kind];
  const e = clamp(edge, -20, 20);
  return clamp(base * (1 + e * 0.012) * (stamina < 40 ? 0.8 : 1), 0.08, 0.4);
}

// Tempo de uma varredura da barra (ms). Rival forte deixa a barra mais rápida.
export function timingSpeed(edge: number) {
  return clamp(1150 + clamp(edge, -20, 20) * 15, 800, 1450);
}

// Converte a precisão (0-1) em chance de gol em uma finalização
export function finishGoalChance(quality: number, edge: number, stamina: number, kind: 'chute' | 'drible' | 'toque' | 'longe') {
  const e = clamp(edge, -20, 20);
  const curve = {
    chute: 0.08 + quality * 0.72,
    drible: 0.12 + quality * 0.8,
    toque: 0.1 + quality * 0.55,
    longe: 0.04 + quality * 0.6,
  }[kind];
  const tired = stamina < 40 ? 0.08 : 0;
  return clamp(curve + e * 0.006 - tired, 0.03, 0.93);
}

// Nota do lance (4,0 a 10,0) a partir da precisão
export function qualityToRating(q: number) {
  return Math.round((4 + q * 6) * 10) / 10;
}

// ===== Pênaltis e faltas =====
// Gol dividido em 3 colunas (0 esquerda, 1 meio, 2 direita) e 2 alturas (0 alto, 1 baixo)
export interface GoalTarget {
  col: 0 | 1 | 2;
  row: 0 | 1;
}

export const COL_NAME = ['canto esquerdo', 'meio', 'canto direito'];

// Goleiro rival: tem mania de pular para um lado e às vezes "lê" o último chute
export function keeperDive(mania: 0 | 1 | 2, lastUserCol: number | null): 0 | 1 | 2 {
  const r = Math.random();
  if (lastUserCol !== null && r < 0.3) return lastUserCol as 0 | 1 | 2;
  if (r < 0.65) return mania;
  return Math.floor(Math.random() * 3) as 0 | 1 | 2;
}

// Batedor rival: tem canto preferido (o jogador pode perceber o padrão)
export function kickerCol(mania: 0 | 1 | 2): 0 | 1 | 2 {
  return Math.random() < 0.55 ? mania : (Math.floor(Math.random() * 3) as 0 | 1 | 2);
}

export type KickOutcome = 'gol' | 'defesa' | 'fora' | 'trave' | 'barreira';

// Resolve uma cobrança do jogador (pênalti ou falta)
export function resolveUserKick(
  target: GoalTarget,
  power: number, // precisão da barra de força (0-1)
  dive: 0 | 1 | 2,
  isFreeKick: boolean
): KickOutcome {
  if (power < 0.3) {
    // Força errada: alto vai por cima, baixo sai fraco
    return target.row === 0 ? 'fora' : 'defesa';
  }
  if (isFreeKick && target.row === 1 && Math.random() < 0.45) return 'barreira';
  if (target.col !== 1 && target.row === 0 && power < 0.55 && Math.random() < 0.35) return 'trave';
  if (dive === target.col) {
    const saveChance = target.col === 1 ? 0.9 : target.row === 0 ? 0.4 : 0.8;
    if (Math.random() < saveChance) return 'defesa';
  }
  if (isFreeKick && Math.random() < 0.25) return 'fora';
  return 'gol';
}

// Resolve um chute do rival contra o goleiro do jogador
export function resolveRivalKick(userDive: 0 | 1 | 2, col: 0 | 1 | 2, isPenalty: boolean): KickOutcome {
  const miss = isPenalty ? 0.08 : 0.22;
  if (Math.random() < miss) return Math.random() < 0.5 ? 'fora' : 'trave';
  if (userDive === col && Math.random() < (isPenalty ? 0.82 : 0.85)) return 'defesa';
  return 'gol';
}

// ===== Narração =====
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export const NARRATION = {
  kickoff: (home: string) => pick([`Rola a bola! ${home} dá a saída.`, `Começa o jogo! Apita o árbitro.`]),
  pressure: (t: string) =>
    pick([
      `${t} troca passes no campo de ataque.`,
      `${t} pressiona a saída de bola.`,
      `${t} gira o jogo pela direita.`,
      `${t} tenta pelo meio, a defesa corta.`,
      `Cruzamento do ${t}, a zaga afasta.`,
      `${t} rouba a bola no meio-campo.`,
    ]),
  autoMiss: (t: string) =>
    pick([
      `${t} finaliza, a bola passa raspando a trave!`,
      `Chute do ${t} para fora. Tiro de meta.`,
      `${t} cabeceia e o goleiro segura firme.`,
      `Bomba do ${t}! O goleiro espalma para escanteio.`,
    ]),
  autoGoal: (t: string) =>
    pick([`GOL do ${t}! Finalização no canto!`, `GOL do ${t}! Cabeçada certeira após o escanteio!`, `GOL do ${t}! Chute de primeira, sem chance!`]),
  tired: (t: string) => `O ${t} sente o cansaço. Hora de mexer no time?`,
  oppTactic: (t: string, tac: Tactic) =>
    tac === 'ataque' ? `O ${t} se lança ao ataque em busca do gol!` : tac === 'retranca' ? `O ${t} recua e se fecha na retranca.` : `O ${t} volta a equilibrar o jogo.`,
  card: (t: string) => pick([`Cartão amarelo para o ${t} por falta dura.`, `Amarelo para o ${t}: reclamação.`]),
};

export function kickText(o: KickOutcome, forUser: boolean, team: string) {
  switch (o) {
    case 'gol':
      return `GOL do ${team}!`;
    case 'defesa':
      return forUser ? `O goleiro defendeu a cobrança do ${team}!` : `DEFESAÇA! O goleiro pegou o chute do ${team}!`;
    case 'fora':
      return `${team} manda para fora!`;
    case 'trave':
      return `NA TRAVE! ${team} quase marca!`;
    case 'barreira':
      return `A bola bate na barreira!`;
  }
}
