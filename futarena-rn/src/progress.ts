import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { COSMETICS, CosmeticType, DEFAULT_EQUIPPED, getCosmetic } from './cosmetics';

// Perfil do jogador: carteira única de moedas, nível, itens, prêmio diário,
// missões do dia e conquistas. Tudo salvo no celular (AsyncStorage).

const PROFILE_KEY = 'arena_profile_v1';
const START_COINS = 300;

export const DAILY_REWARDS = [50, 75, 100, 125, 150, 200, 300];

export interface MissionDef {
  id: string;
  title: string;
  target: number;
  reward: number;
}

const MISSION_POOL: MissionDef[] = [
  { id: 'play_2', title: 'Jogue 2 partidas', target: 2, reward: 60 },
  { id: 'play_3', title: 'Jogue 3 partidas', target: 3, reward: 90 },
  { id: 'win_1', title: 'Vença 1 partida', target: 1, reward: 80 },
  { id: 'win_2', title: 'Vença 2 partidas', target: 2, reward: 130 },
  { id: 'goals_5', title: 'Marque 5 gols', target: 5, reward: 80 },
  { id: 'goals_8', title: 'Marque 8 gols', target: 8, reward: 120 },
  { id: 'clean_1', title: 'Vença sem sofrer gol', target: 1, reward: 110 },
  { id: 'margin_2', title: 'Vença por 2 gols ou mais', target: 1, reward: 100 },
  { id: 'arcade_1', title: 'Jogue 1 partida no campeonato', target: 1, reward: 70 },
  { id: 'quick_2', title: 'Jogue 2 partidas rápidas', target: 2, reward: 60 },
  { id: 'craque_1', title: 'Jogue 1 partida no Modo Craque', target: 1, reward: 70 },
  { id: 'lances_5', title: 'Vença 5 lances decisivos', target: 5, reward: 90 },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  reward: number;
  unlocks?: string; // item da loja liberado
  icon: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'primeira_vitoria', title: 'Primeira vitória', description: 'Vença sua primeira partida.', reward: 100, icon: '🥇' },
  { id: 'goleada', title: 'Goleada', description: 'Vença por 4 gols ou mais.', reward: 200, unlocks: 'cel_ouro', icon: '💥' },
  { id: 'virada', title: 'Virada histórica', description: 'Vença uma partida depois de estar perdendo.', reward: 150, icon: '🔄' },
  { id: 'gol_fim', title: 'No apagar das luzes', description: 'Vença com gol depois dos 80 minutos.', reward: 100, icon: '⏱️' },
  { id: 'sequencia_3', title: 'Embalado', description: 'Vença 3 partidas seguidas.', reward: 200, icon: '🔥' },
  { id: 'partidas_10', title: 'Titular', description: 'Jogue 10 partidas.', reward: 150, icon: '👟' },
  { id: 'partidas_50', title: 'Veterano', description: 'Jogue 50 partidas.', reward: 400, icon: '🎖️' },
  { id: 'gols_50', title: 'Artilheiro', description: 'Marque 50 gols.', reward: 300, icon: '⚽' },
  { id: 'campeao', title: 'Campeão', description: 'Termine um campeonato em 1º lugar.', reward: 500, unlocks: 'pitch_ouro', icon: '🏆' },
  { id: 'colecionador', title: 'Colecionador', description: 'Tenha 6 itens visuais.', reward: 250, icon: '🎨' },
  { id: 'paredao', title: 'Paredão', description: 'Faça 2 defesas de pênalti numa partida do Modo Craque.', reward: 200, icon: '🧤' },
  { id: 'perfeito', title: 'Craque perfeito', description: 'Vença todos os lances decisivos de uma partida (mínimo 4).', reward: 250, icon: '🎯' },
  { id: 'disputa', title: 'Sangue frio', description: 'Vença uma disputa de pênaltis.', reward: 150, icon: '🥅' },
];

export interface MissionState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface Profile {
  coins: number;
  xp: number; // total acumulado
  owned: string[];
  equipped: Record<CosmeticType, string>;
  daily: { lastClaim: string | null; streak: number };
  missions: { date: string; list: MissionState[] };
  achievements: Record<string, string>; // id -> data
  totals: { matches: number; wins: number; goals: number; winStreak: number };
  favoriteTeam: string | null; // time do coração (veste o app)
  favoriteAsked: boolean; // já perguntamos na primeira abertura
  matchStyle: MatchStyle; // Arena clássica (assistir) ou Modo Craque (interativo)
}

export type MatchStyle = 'classic' | 'craque';

// Desempenho no Modo Craque (lances decisivos, pênaltis e palpite)
export interface CraqueStats {
  momentsWon: number;
  momentsTotal: number;
  penaltySaves: number;
  shootoutWon?: boolean;
  predictionBonus: number;
}

export interface MatchRewardInput {
  mode: 'quick' | 'arcade';
  goalsFor: number;
  goalsAgainst: number;
  wasTurnaround?: boolean;
  hadLateGoal?: boolean;
  simulated?: boolean;
  craque?: CraqueStats;
}

export interface RewardSummary {
  coins: number; // moedas da partida
  xp: number;
  levelUp: number | null; // novo nível, se subiu
  levelUpCoins: number;
  missionsCompleted: string[]; // títulos (prontas para resgatar)
  achievements: AchievementDef[];
  achievementCoins: number;
}

// ===== Nível =====
// Nível n exige 100 + 50*(n-1) XP a partir do nível anterior.
export function levelFromXp(xp: number) {
  let level = 1;
  let need = 100;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    level++;
    need = 100 + 50 * (level - 1);
  }
  return { level, current: rest, needed: need };
}

// ===== Datas =====
function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

// Sorteio fixo por dia: as mesmas 3 missões o dia inteiro
function pickMissions(date: string): MissionState[] {
  let seed = 0;
  for (const ch of date) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...MISSION_POOL];
  const out: MissionState[] = [];
  while (out.length < 3 && pool.length) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const i = seed % pool.length;
    out.push({ id: pool[i].id, progress: 0, claimed: false });
    pool.splice(i, 1);
  }
  return out;
}

export function getMissionDef(id: string) {
  return MISSION_POOL.find(m => m.id === id);
}

function defaultProfile(): Profile {
  return {
    coins: START_COINS,
    xp: 0,
    owned: COSMETICS.filter(c => c.price === 0 && !c.achievement).map(c => c.id),
    equipped: { ...DEFAULT_EQUIPPED },
    daily: { lastClaim: null, streak: 0 },
    missions: { date: dayKey(), list: pickMissions(dayKey()) },
    achievements: {},
    totals: { matches: 0, wins: 0, goals: 0, winStreak: 0 },
    favoriteTeam: null,
    favoriteAsked: false,
    matchStyle: 'classic',
  };
}

// ===== Estado em memória + assinantes =====
let profile: Profile | null = null;
let loading: Promise<Profile> | null = null;
const listeners = new Set<(p: Profile) => void>();

function refreshMissions(p: Profile) {
  const today = dayKey();
  if (p.missions.date !== today) {
    p.missions = { date: today, list: pickMissions(today) };
  }
}

async function persist() {
  if (!profile) return;
  const snapshot = { ...profile };
  listeners.forEach(fn => fn(snapshot));
  try {
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (e) {
    if (__DEV__) console.warn('ProgressManager: falha ao salvar', e);
  }
}

async function load(): Promise<Profile> {
  if (profile) return profile;
  if (!loading) {
    loading = (async () => {
      let p = defaultProfile();
      try {
        const raw = await AsyncStorage.getItem(PROFILE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          p = {
            ...p,
            ...saved,
            equipped: { ...DEFAULT_EQUIPPED, ...(saved.equipped || {}) },
            totals: { ...p.totals, ...(saved.totals || {}) },
            daily: { ...p.daily, ...(saved.daily || {}) },
          };
        }
      } catch (e) {}
      refreshMissions(p);
      profile = p;
      return p;
    })();
  }
  return loading;
}

function unlockAchievement(p: Profile, id: string, out: AchievementDef[]) {
  if (p.achievements[id]) return;
  const def = ACHIEVEMENTS.find(a => a.id === id);
  if (!def) return;
  p.achievements[id] = dayKey();
  p.coins += def.reward;
  if (def.unlocks && !p.owned.includes(def.unlocks)) p.owned.push(def.unlocks);
  out.push(def);
}

export const ProgressManager = {
  load,

  get: () => profile,

  // Troca as missões quando vira o dia com o app aberto
  async refreshDay() {
    const p = await load();
    const before = p.missions.date;
    refreshMissions(p);
    if (p.missions.date !== before) await persist();
    else listeners.forEach(fn => fn({ ...p }));
  },

  subscribe(fn: (p: Profile) => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  // ----- Moedas -----
  async addCoins(amount: number) {
    const p = await load();
    p.coins = Math.max(0, p.coins + amount);
    await persist();
    return p.coins;
  },

  async spendCoins(amount: number): Promise<boolean> {
    const p = await load();
    if (p.coins < amount) return false;
    p.coins -= amount;
    await persist();
    return true;
  },

  // ----- Prêmio diário -----
  canClaimDaily(p: Profile) {
    return p.daily.lastClaim !== dayKey();
  },

  // Dia da sequência que será resgatado hoje (1 a 7)
  nextDailyDay(p: Profile) {
    if (p.daily.lastClaim === dayKey()) return p.daily.streak;
    const continues = p.daily.lastClaim === yesterdayKey();
    return continues ? (p.daily.streak % 7) + 1 : 1;
  },

  async claimDaily(): Promise<number> {
    const p = await load();
    if (!ProgressManager.canClaimDaily(p)) return 0;
    const day = ProgressManager.nextDailyDay(p);
    const reward = DAILY_REWARDS[day - 1];
    p.daily = { lastClaim: dayKey(), streak: day };
    p.coins += reward;
    await persist();
    return reward;
  },

  // ----- Missões -----
  async claimMission(id: string): Promise<number> {
    const p = await load();
    refreshMissions(p);
    const m = p.missions.list.find(x => x.id === id);
    const def = getMissionDef(id);
    if (!m || !def || m.claimed || m.progress < def.target) return 0;
    m.claimed = true;
    p.coins += def.reward;
    p.xp += 25;
    await persist();
    return def.reward;
  },

  // ----- Time do coração -----
  async setFavorite(teamId: string | null) {
    const p = await load();
    p.favoriteTeam = teamId;
    p.favoriteAsked = true;
    await persist();
  },

  async setMatchStyle(style: MatchStyle) {
    const p = await load();
    p.matchStyle = style;
    await persist();
  },

  async markFavoriteAsked() {
    const p = await load();
    if (p.favoriteAsked) return;
    p.favoriteAsked = true;
    await persist();
  },

  // ----- Loja -----
  async buyItem(id: string): Promise<'ok' | 'sem_moedas' | 'bloqueado' | 'ja_tem'> {
    const p = await load();
    const item = getCosmetic(id);
    if (!item || item.achievement) return 'bloqueado';
    if (p.owned.includes(id)) return 'ja_tem';
    if (item.minLevel && levelFromXp(p.xp).level < item.minLevel) return 'bloqueado';
    if (p.coins < item.price) return 'sem_moedas';
    p.coins -= item.price;
    p.owned.push(id);
    const got: AchievementDef[] = [];
    if (p.owned.length >= 6) unlockAchievement(p, 'colecionador', got);
    await persist();
    return 'ok';
  },

  async equip(id: string) {
    const p = await load();
    const item = getCosmetic(id);
    if (!item || !p.owned.includes(id)) return;
    p.equipped = { ...p.equipped, [item.type]: id };
    await persist();
  },

  // ----- Campeão -----
  async recordChampion(): Promise<AchievementDef[]> {
    const p = await load();
    const got: AchievementDef[] = [];
    unlockAchievement(p, 'campeao', got);
    await persist();
    return got;
  },

  // ----- Fim de partida -----
  async recordMatch(input: MatchRewardInput): Promise<RewardSummary> {
    const p = await load();
    refreshMissions(p);
    const { mode, goalsFor: gf, goalsAgainst: ga } = input;
    const won = gf > ga;
    const draw = gf === ga;

    // Moedas: o campeonato paga mais (mantém a fórmula antiga da campanha)
    let coins: number;
    if (mode === 'arcade') {
      coins = 50 + (won ? 100 + (gf - ga) * 20 : draw ? 30 : 0) + gf * 10;
    } else {
      coins = 20 + (won ? 30 : draw ? 10 : 0) + gf * 5;
    }
    const cq = input.craque;
    // Modo Craque: bônus por lance vencido e pelo palpite certo
    if (cq) coins += cq.momentsWon * 5 + cq.predictionBonus;
    p.coins += coins;

    const summary: RewardSummary = {
      coins,
      xp: 0,
      levelUp: null,
      levelUpCoins: 0,
      missionsCompleted: [],
      achievements: [],
      achievementCoins: 0,
    };

    // Partida simulada só rende moedas
    if (input.simulated) {
      await persist();
      return summary;
    }

    // XP e nível
    const before = levelFromXp(p.xp).level;
    const xp = 20 + (won ? 15 : draw ? 5 : 0) + gf * 5;
    p.xp += xp;
    summary.xp = xp;
    const after = levelFromXp(p.xp).level;
    if (after > before) {
      summary.levelUp = after;
      summary.levelUpCoins = 100 + after * 20;
      p.coins += summary.levelUpCoins;
    }

    // Totais
    p.totals.matches += 1;
    p.totals.goals += gf;
    if (won) {
      p.totals.wins += 1;
      p.totals.winStreak += 1;
    } else {
      p.totals.winStreak = 0;
    }

    // Missões do dia
    for (const m of p.missions.list) {
      const def = getMissionDef(m.id);
      if (!def || m.claimed || m.progress >= def.target) continue;
      let inc = 0;
      if (m.id.startsWith('play_')) inc = 1;
      else if (m.id.startsWith('win_') && won) inc = 1;
      else if (m.id.startsWith('goals_')) inc = gf;
      else if (m.id === 'clean_1' && won && ga === 0) inc = 1;
      else if (m.id === 'margin_2' && gf - ga >= 2) inc = 1;
      else if (m.id === 'arcade_1' && mode === 'arcade') inc = 1;
      else if (m.id === 'quick_2' && mode === 'quick') inc = 1;
      else if (m.id === 'craque_1' && cq) inc = 1;
      else if (m.id === 'lances_5' && cq) inc = cq.momentsWon;
      if (inc > 0) {
        m.progress = Math.min(def.target, m.progress + inc);
        if (m.progress >= def.target) summary.missionsCompleted.push(def.title);
      }
    }

    // Conquistas
    const got: AchievementDef[] = [];
    if (won) unlockAchievement(p, 'primeira_vitoria', got);
    if (won && gf - ga >= 4) unlockAchievement(p, 'goleada', got);
    if (won && input.wasTurnaround) unlockAchievement(p, 'virada', got);
    if (won && input.hadLateGoal) unlockAchievement(p, 'gol_fim', got);
    if (p.totals.winStreak >= 3) unlockAchievement(p, 'sequencia_3', got);
    if (p.totals.matches >= 10) unlockAchievement(p, 'partidas_10', got);
    if (p.totals.matches >= 50) unlockAchievement(p, 'partidas_50', got);
    if (p.totals.goals >= 50) unlockAchievement(p, 'gols_50', got);
    if (cq && cq.penaltySaves >= 2) unlockAchievement(p, 'paredao', got);
    if (cq && cq.momentsTotal >= 4 && cq.momentsWon === cq.momentsTotal) unlockAchievement(p, 'perfeito', got);
    if (cq && cq.shootoutWon) unlockAchievement(p, 'disputa', got);
    summary.achievements = got;
    summary.achievementCoins = got.reduce((s, a) => s + a.reward, 0);

    await persist();
    return summary;
  },

  // Missões prontas e não resgatadas + prêmio diário (para o selo no menu)
  pendingCount(p: Profile) {
    const missions = p.missions.list.filter(m => {
      const def = getMissionDef(m.id);
      return def && !m.claimed && m.progress >= def.target;
    }).length;
    return missions + (ProgressManager.canClaimDaily(p) ? 1 : 0);
  },
};

// Hook: perfil sempre atualizado em qualquer tela
export function useProfile(): Profile | null {
  const [p, setP] = useState<Profile | null>(ProgressManager.get());
  useEffect(() => {
    let alive = true;
    load().then(loaded => alive && setP({ ...loaded }));
    const off = ProgressManager.subscribe(np => setP({ ...np }));
    return () => {
      alive = false;
      off();
    };
  }, []);
  return p;
}
