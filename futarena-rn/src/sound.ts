import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';
import { StorageManager } from './storage';

// Efeitos sonoros do jogo (arquivos em assets/sons, do Mixkit: licença gratuita
// para apps, sem exigência de crédito). Música de fundo foi removida por enquanto:
// trilhas autorais entram numa versão futura.
const SOURCES = {
  whistle: require('../assets/sons/apito.mp3'),
  goal: require('../assets/sons/gol.mp3'),
  kick: require('../assets/sons/chute.mp3'),
  click: require('../assets/sons/clique.mp3'),
  crowd: require('../assets/sons/torcida.mp3'),
};

type SfxName = keyof typeof SOURCES;

const VOLUMES: Record<SfxName, number> = {
  whistle: 0.8,
  goal: 0.9,
  kick: 0.6,
  click: 0.5,
  crowd: 0.35,
};

let isSoundEnabled = true;
let initialized = false;
let initPromise: Promise<void> | null = null;
const players: Partial<Record<SfxName, AudioPlayer>> = {};
let lastKickAt = 0;

function getPlayer(name: SfxName): AudioPlayer | null {
  try {
    if (!players[name]) {
      const p = createAudioPlayer(SOURCES[name]);
      p.volume = VOLUMES[name];
      if (name === 'crowd') p.loop = true;
      players[name] = p;
    }
    return players[name] ?? null;
  } catch (e) {
    if (__DEV__) console.warn('SoundManager: falha ao criar player', name, e);
    return null;
  }
}

// Toca do início; qualquer erro nativo é ignorado para nunca derrubar o jogo
function play(name: SfxName) {
  if (!isSoundEnabled) return;
  const p = getPlayer(name);
  if (!p) return;
  try {
    p.seekTo(0);
    p.play();
  } catch (e) {
    if (__DEV__) console.warn('SoundManager: falha ao tocar', name, e);
  }
}

export const SoundManager = {
  init: async () => {
    if (initialized) return;
    if (!initPromise) {
      initPromise = (async () => {
        try {
          isSoundEnabled = await StorageManager.getSoundEnabled();
        } catch (e) {
          isSoundEnabled = true;
        }
        try {
          await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
        } catch (e) {}
        // Pré-carrega os efeitos curtos para não haver atraso no primeiro toque
        (['click', 'whistle', 'kick', 'goal'] as SfxName[]).forEach(getPlayer);
        initialized = true;
      })();
    }
    return initPromise;
  },

  toggleSound: async (): Promise<boolean> => {
    isSoundEnabled = !isSoundEnabled;
    if (!isSoundEnabled) SoundManager.stopCrowd();
    try {
      await StorageManager.setSoundEnabled(isSoundEnabled);
    } catch (e) {}
    return isSoundEnabled;
  },

  getSoundEnabled: () => isSoundEnabled,

  playWhistle: () => play('whistle'),
  playGoal: () => play('goal'),
  playClick: () => play('click'),

  // Colisões acontecem muitas vezes por segundo: limita a um chute a cada 150 ms
  playCollision: () => {
    const now = Date.now();
    if (now - lastKickAt < 150) return;
    lastKickAt = now;
    play('kick');
  },

  startCrowd: () => {
    if (!isSoundEnabled) return;
    const p = getPlayer('crowd');
    if (!p) return;
    try {
      p.seekTo(0);
      p.play();
    } catch (e) {}
  },

  stopCrowd: () => {
    const p = players.crowd;
    if (!p) return;
    try {
      p.pause();
    } catch (e) {}
  },
};
