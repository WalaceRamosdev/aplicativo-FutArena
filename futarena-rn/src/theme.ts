// Paleta "Dia de clássico": céu azul, gramado verde e botões em cores fortes.
// Fundos saturados de média luminosidade mantêm o texto branco legível.
export const C = {
  skyTop: '#3A97FF',
  sky: '#2479F0',
  skyDeep: '#1559C9',
  grass: '#3DBE55',
  grassDark: '#2A9A41',
  grassStripe: '#47CC60',
  yellow: '#FFD23F',
  yellowDark: '#D9A400',
  yellowText: '#5A3D00',
  coral: '#FF5A5F',
  coralDark: '#C73A3F',
  purple: '#7B5CFF',
  purpleDark: '#5A3FD6',
  mint: '#2ED3B7',
  mintDark: '#1DA08A',
  white: '#FFFFFF',
  ink: '#0E2A5C',
  inkSoft: '#3D5A8C',
  textSoft: '#D4E6FF',
  card: 'rgba(8, 36, 104, 0.32)',
  cardStrong: 'rgba(8, 36, 104, 0.5)',
  cardLine: 'rgba(255, 255, 255, 0.22)',
  overlay: 'rgba(8, 30, 80, 0.82)',
};

export const SKY_GRADIENT = [C.skyTop, C.sky, C.skyDeep] as const;

// Fonte dos títulos (carregada em App.tsx). Cai na fonte do sistema se não carregar.
export const TITLE_FONT = 'LilitaOne_400Regular';

export type ButtonTone = 'yellow' | 'coral' | 'purple' | 'mint' | 'white' | 'green';

export const TONES: Record<ButtonTone, { bg: string; edge: string; text: string }> = {
  yellow: { bg: C.yellow, edge: C.yellowDark, text: C.yellowText },
  coral: { bg: C.coral, edge: C.coralDark, text: C.white },
  purple: { bg: C.purple, edge: C.purpleDark, text: C.white },
  mint: { bg: C.mint, edge: C.mintDark, text: C.white },
  green: { bg: C.grass, edge: C.grassDark, text: C.white },
  white: { bg: C.white, edge: '#C9D8F0', text: C.ink },
};
