// Catálogo de itens visuais. Nenhum item muda o resultado da partida:
// só a aparência (gramado, comemoração do gol e placar).

export type CosmeticType = 'pitch' | 'celebration' | 'scoreboard';

export interface PitchStyle {
  base: string;
  stripe: string;
  lines: string;
  border: string;
}

export interface CelebrationStyle {
  title: string;
  particles: string[];
  background: string;
}

export interface ScoreboardStyle {
  left: [string, string];
  right: [string, string];
  center: string;
}

export interface CosmeticItem {
  id: string;
  type: CosmeticType;
  name: string;
  description: string;
  price: number; // em moedas; 0 = item inicial
  minLevel?: number; // exige nível do jogador
  achievement?: string; // liberado por conquista, não pela loja
  preview: string[]; // cores para a miniatura na loja
  pitch?: PitchStyle;
  celebration?: CelebrationStyle;
  scoreboard?: ScoreboardStyle;
}

export const COSMETICS: CosmeticItem[] = [
  // ===== Gramados =====
  {
    id: 'pitch_classico', type: 'pitch', name: 'Gramado clássico', price: 0,
    description: 'Verde listrado de dia de jogo.',
    preview: ['#3DBE55', '#47CC60'],
    pitch: { base: '#3DBE55', stripe: '#47CC60', lines: 'rgba(255,255,255,0.75)', border: '#FFFFFF' },
  },
  {
    id: 'pitch_varzea', type: 'pitch', name: 'Terrão da várzea', price: 400,
    description: 'Campo de terra batida, raiz do futebol.',
    preview: ['#C98A4B', '#B8783A'],
    pitch: { base: '#C98A4B', stripe: '#B8783A', lines: 'rgba(255,255,255,0.8)', border: '#FFE7C2' },
  },
  {
    id: 'pitch_noturno', type: 'pitch', name: 'Jogo noturno', price: 600,
    description: 'Gramado sob os refletores.',
    preview: ['#1F7A3A', '#25904A'],
    pitch: { base: '#1F7A3A', stripe: '#25904A', lines: 'rgba(255,255,255,0.85)', border: '#FFD23F' },
  },
  {
    id: 'pitch_areia', type: 'pitch', name: 'Futebol de areia', price: 800,
    description: 'Clima de praia na arena.',
    preview: ['#F2D27A', '#E8C462'],
    pitch: { base: '#F2D27A', stripe: '#E8C462', lines: 'rgba(255,255,255,0.9)', border: '#2ED3B7' },
  },
  {
    id: 'pitch_neve', type: 'pitch', name: 'Campo nevado', price: 1000, minLevel: 5,
    description: 'Jogo de inverno europeu.',
    preview: ['#EAF4FF', '#D6E8FB'],
    pitch: { base: '#EAF4FF', stripe: '#D6E8FB', lines: 'rgba(36,121,240,0.6)', border: '#2479F0' },
  },
  {
    id: 'pitch_ouro', type: 'pitch', name: 'Gramado de ouro', price: 0, achievement: 'campeao',
    description: 'Prêmio por ser campeão de uma liga.',
    preview: ['#E8B923', '#F5CB3A'],
    pitch: { base: '#E8B923', stripe: '#F5CB3A', lines: 'rgba(255,255,255,0.9)', border: '#FFFFFF' },
  },

  // ===== Comemorações =====
  {
    id: 'cel_confete', type: 'celebration', name: 'Confete', price: 0,
    description: 'Chuva de papel colorido.',
    preview: ['#FFD23F', '#FFFFFF', '#E5383B'],
    celebration: { title: 'GOOOOL!', particles: ['#FFD23F', '#FFFFFF', '#E5383B', '#2E9E4A'], background: 'rgba(11, 31, 58, 0.95)' },
  },
  {
    id: 'cel_verde_amarelo', type: 'celebration', name: 'Verde e amarelo', price: 300,
    description: 'Festa nas cores do Brasil.',
    preview: ['#009C3B', '#FFDF00', '#002776'],
    celebration: { title: 'É DO BRASIL!', particles: ['#009C3B', '#FFDF00', '#002776', '#FFFFFF'], background: 'rgba(0, 120, 50, 0.94)' },
  },
  {
    id: 'cel_fogos', type: 'celebration', name: 'Fogos de artifício', price: 500,
    description: 'Céu iluminado a cada gol.',
    preview: ['#FF8A00', '#FF3D7F', '#FFE45C'],
    celebration: { title: 'GOLAÇO!', particles: ['#FF8A00', '#FF3D7F', '#FFE45C', '#B26BFF'], background: 'rgba(40, 20, 90, 0.94)' },
  },
  {
    id: 'cel_neon', type: 'celebration', name: 'Neon arcade', price: 700, minLevel: 3,
    description: 'Visual de fliperama anos 80.',
    preview: ['#FF007F', '#00E5FF', '#CC00FF'],
    celebration: { title: 'GOAL!!!', particles: ['#FF007F', '#00E5FF', '#CC00FF', '#00FF66'], background: 'rgba(20, 6, 40, 0.95)' },
  },
  {
    id: 'cel_ouro', type: 'celebration', name: 'Chuva de ouro', price: 0, achievement: 'goleada',
    description: 'Prêmio por golear por 4 ou mais.',
    preview: ['#FFD23F', '#FFB800', '#FFF3B0'],
    celebration: { title: 'GOLAÇO DE OURO!', particles: ['#FFD23F', '#FFB800', '#FFF3B0', '#FFFFFF'], background: 'rgba(120, 80, 0, 0.94)' },
  },

  // ===== Placares =====
  {
    id: 'sb_padrao', type: 'scoreboard', name: 'Placar TV', price: 0,
    description: 'Azul-marinho e vermelho de transmissão.',
    preview: ['#16335C', '#C1272D'],
    scoreboard: { left: ['#1F4373', '#0B1F3A'], right: ['#D3343A', '#8E1B20'], center: '#0B1F3A' },
  },
  {
    id: 'sb_retro', type: 'scoreboard', name: 'Placar retrô', price: 350,
    description: 'Laranja e verde de estádio antigo.',
    preview: ['#FF8A00', '#2A9A41'],
    scoreboard: { left: ['#FF9A1F', '#E07600'], right: ['#3DBE55', '#2A9A41'], center: '#2B1A00' },
  },
  {
    id: 'sb_classico', type: 'scoreboard', name: 'Placar clássico', price: 500,
    description: 'Preto e branco elegante.',
    preview: ['#222222', '#F5F5F5'],
    scoreboard: { left: ['#333333', '#111111'], right: ['#5C6B80', '#3B475A'], center: '#000000' },
  },
  {
    id: 'sb_tropical', type: 'scoreboard', name: 'Placar tropical', price: 650, minLevel: 4,
    description: 'Menta e rosa de verão.',
    preview: ['#2ED3B7', '#FF3D7F'],
    scoreboard: { left: ['#2ED3B7', '#1DA08A'], right: ['#FF5C93', '#E0306B'], center: '#0B3D36' },
  },
];

export const DEFAULT_EQUIPPED: Record<CosmeticType, string> = {
  pitch: 'pitch_classico',
  celebration: 'cel_confete',
  scoreboard: 'sb_padrao',
};

export const COSMETIC_TYPE_LABEL: Record<CosmeticType, string> = {
  pitch: 'Gramados',
  celebration: 'Comemorações',
  scoreboard: 'Placares',
};

export function getCosmetic(id: string): CosmeticItem | undefined {
  return COSMETICS.find(c => c.id === id);
}

export function getEquippedStyle<T extends CosmeticType>(type: T, id: string | undefined): CosmeticItem {
  return getCosmetic(id || '') ?? getCosmetic(DEFAULT_EQUIPPED[type])!;
}
