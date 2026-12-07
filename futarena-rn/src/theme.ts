// Paleta "Transmissão de jogo": gramado de estádio, linhas
// brancas, faixas azul-marinho de TV e amarelo de placar. Cores vivas, mas
// sóbrias, para parecer futebol de verdade e não desenho animado.
export const C = {
  // Gramado (fundo de todas as telas)
  grassTop: '#2E9E4A',
  grass: '#23893D',
  grassDeep: '#186E2F',
  grassStripe: 'rgba(255, 255, 255, 0.045)',
  grassDark: '#145A27',
  // Faixas de transmissão
  navy: '#0B1F3A',
  navySoft: '#16335C',
  yellow: '#FFD23F',
  yellowDark: '#C99A00',
  yellowText: '#1A1400',
  red: '#E5383B',
  redDark: '#A4161A',
  // Neutros
  white: '#FFFFFF',
  ink: '#0B1F3A',
  inkSoft: '#4A5A70',
  textSoft: '#DDF3E2',
  card: 'rgba(5, 35, 15, 0.38)',
  cardStrong: 'rgba(5, 35, 15, 0.55)',
  cardLine: 'rgba(255, 255, 255, 0.16)',
  overlay: 'rgba(4, 22, 10, 0.86)',
  // Nomes antigos mantidos para as telas que ainda os usam
  sky: '#23893D',
  skyTop: '#2E9E4A',
  skyDeep: '#186E2F',
  coral: '#E5383B',
  coralDark: '#A4161A',
  purple: '#16335C',
  purpleDark: '#0B1F3A',
  mint: '#FFFFFF',
  mintDark: '#C9D3DE',
};

// O gramado listrado é desenhado uma vez no App, atrás de todas as telas.
// Este gradiente é só um véu por cima dele (escurece de leve as bordas).
export const SKY_GRADIENT = ['rgba(0, 0, 0, 0)', 'rgba(4, 30, 12, 0.18)', 'rgba(4, 30, 12, 0.45)'] as const;

// Fontes condensadas de placar (carregadas em App.tsx)
export const TITLE_FONT = 'BarlowCondensed_800ExtraBold_Italic';
export const LABEL_FONT = 'BarlowCondensed_700Bold';

export type ButtonTone = 'yellow' | 'coral' | 'purple' | 'mint' | 'white' | 'green' | 'navy' | 'red';

export const TONES: Record<ButtonTone, { bg: string; edge: string; text: string }> = {
  yellow: { bg: C.yellow, edge: C.yellowDark, text: C.yellowText },
  navy: { bg: C.navy, edge: '#050E1C', text: C.white },
  purple: { bg: C.navy, edge: '#050E1C', text: C.white },
  red: { bg: C.red, edge: C.redDark, text: C.white },
  coral: { bg: C.red, edge: C.redDark, text: C.white },
  white: { bg: C.white, edge: '#B9C6D3', text: C.navy },
  mint: { bg: C.white, edge: '#B9C6D3', text: C.navy },
  green: { bg: C.grassDeep, edge: C.grassDark, text: C.white },
};
