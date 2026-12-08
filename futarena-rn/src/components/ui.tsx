import React, { createContext, useContext, useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  Vibration,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, TITLE_FONT, LABEL_FONT, TONES, ButtonTone } from '../theme';
import { levelFromXp, Profile, ProgressManager, useProfile, MatchStyle } from '../progress';
import { SoundManager } from '../sound';
import { Team } from '../types';
import { TeamAccent } from '../teamTheme';
import { getBadgeSource } from '../badges';

// Cores do time do coração disponíveis para qualquer componente
export const TeamAccentContext = createContext<TeamAccent | null>(null);

function darken(hex: string, amount = 0.3) {
  const h = hex.replace('#', '');
  if (h.length < 6) return hex;
  const ch = (i: number) =>
    Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - amount))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

const EDGE = 3;
const SKEW = '-8deg';
const UNSKEW = '8deg';

// Gramado de estádio com faixas de corte, desenhado atrás de todas as telas
export function PitchBackground({ team }: { team?: Team | null }) {
  const { height, width } = Dimensions.get('window');
  const badge = team ? getBadgeSource(team.badge) : null;
  const markSize = width * 0.62;
  const band = 64;
  const count = Math.ceil(height / band) + 1;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[C.grassTop, C.grass, C.grassDeep]} style={StyleSheet.absoluteFill} />
      {Array.from({ length: count }).map((_, i) =>
        i % 2 === 0 ? (
          <View key={i} style={{ position: 'absolute', top: i * band, left: 0, right: 0, height: band, backgroundColor: C.grassStripe }} />
        ) : null
      )}
      {/* Marcas discretas do campo: linha do meio e círculo central */}
      <View style={[styles.halfLine, { top: height * 0.42 }]} />
      <View
        style={[
          styles.centerCircle,
          { top: height * 0.42 - width * 0.3, left: width * 0.2, width: width * 0.6, height: width * 0.6, borderRadius: width * 0.3 },
        ]}
      />
      {/* Escudo do time do coração como marca-d'água no círculo central */}
      {badge ? (
        <Image
          source={badge}
          resizeMode="contain"
          style={{
            position: 'absolute',
            top: height * 0.42 - markSize / 2,
            left: (width - markSize) / 2,
            width: markSize,
            height: markSize,
            opacity: 0.1,
          }}
        />
      ) : null}
    </View>
  );
}

// Botão estilo faixa de transmissão: inclinado, borda inferior e texto condensado
export function GameButton({
  label,
  sublabel,
  icon,
  tone = 'yellow',
  onPress,
  style,
  size = 'md',
  disabled,
  badge,
}: {
  label: string;
  sublabel?: string;
  icon?: string;
  tone?: ButtonTone | 'team';
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  badge?: number;
}) {
  const press = useRef(new Animated.Value(0)).current;
  const accent = useContext(TeamAccentContext);
  const t =
    tone === 'team'
      ? accent
        ? { bg: accent.main, edge: darken(accent.main), text: accent.text }
        : TONES.yellow
      : TONES[tone];
  const pad = size === 'lg' ? 15 : size === 'sm' ? 8 : 12;
  const fontSize = size === 'lg' ? 24 : size === 'sm' ? 15 : 19;

  const animate = (to: number) =>
    Animated.timing(press, { toValue: to, duration: 60, useNativeDriver: true }).start();

  return (
    <Pressable
      onPressIn={() => animate(1)}
      onPressOut={() => animate(0)}
      onPress={() => {
        if (disabled) return;
        SoundManager.playClick();
        Vibration.vibrate(8);
        onPress();
      }}
      style={[{ opacity: disabled ? 0.55 : 1 }, style]}
    >
      <View style={[styles.edge, { backgroundColor: t.edge, transform: [{ skewX: SKEW }] }]}>
        <Animated.View
          style={[
            styles.face,
            {
              backgroundColor: t.bg,
              paddingVertical: pad,
              transform: [{ translateY: press.interpolate({ inputRange: [0, 1], outputRange: [-EDGE, 0] }) }],
            },
          ]}
        >
          {/* Filete de destaque à esquerda, como nas vinhetas de TV */}
          <View
            style={[
              styles.accent,
              { backgroundColor: tone === 'team' && accent ? accent.alt : tone === 'yellow' ? C.navy : C.yellow },
            ]}
          />
          <View style={[styles.row, { transform: [{ skewX: UNSKEW }] }]}>
            {icon ? <Text style={{ fontSize: fontSize - 2, marginRight: 8 }}>{icon}</Text> : null}
            <View style={{ alignItems: 'center', flexShrink: 1 }}>
              <Text style={[styles.label, { color: t.text, fontSize }]} numberOfLines={1}>
                {label.toUpperCase()}
              </Text>
              {sublabel ? (
                <Text style={[styles.sublabel, { color: t.text }]} numberOfLines={1}>
                  {sublabel}
                </Text>
              ) : null}
            </View>
          </View>
        </Animated.View>
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// Título em fonte de placar
export function TitleText({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

// Moedas: etiqueta amarela que pulsa quando o valor muda
export function CoinPill({ coins, style }: { coins: number; style?: StyleProp<ViewStyle> }) {
  const bump = useRef(new Animated.Value(1)).current;
  const prev = useRef(coins);
  useEffect(() => {
    if (prev.current !== coins) {
      prev.current = coins;
      bump.setValue(1.15);
      Animated.spring(bump, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    }
  }, [coins]);
  return (
    <Animated.View style={[styles.tag, { backgroundColor: C.yellow, transform: [{ skewX: SKEW }, { scale: bump }] }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ skewX: UNSKEW }] }}>
        <View style={styles.coinDot} />
        <Text style={[styles.tagText, { color: C.yellowText }]}>{coins.toLocaleString('pt-BR')}</Text>
      </View>
    </Animated.View>
  );
}

// Nível: faixa azul-marinho com barra de XP amarela
export function LevelPill({ xp }: { xp: number }) {
  const lv = levelFromXp(xp);
  const pct = Math.round((lv.current / lv.needed) * 100);
  return (
    <View style={[styles.tag, { backgroundColor: C.navy, transform: [{ skewX: SKEW }] }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, transform: [{ skewX: UNSKEW }] }}>
        <Text style={[styles.tagText, { color: C.yellow }]}>NÍV {lv.level}</Text>
        <View style={styles.xpTrack}>
          <View style={[styles.xpFill, { width: `${pct}%` }]} />
        </View>
      </View>
    </View>
  );
}

// Barra do topo: nível, título e moedas
export function TopBar({
  profile,
  onBack,
  title,
}: {
  profile: Profile | null;
  onBack?: () => void;
  title?: string;
}) {
  return (
    <View style={styles.topBar}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.8}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
      ) : profile ? (
        <LevelPill xp={profile.xp} />
      ) : (
        <View />
      )}
      {title ? <TitleText style={styles.topTitle}>{title.toUpperCase()}</TitleText> : null}
      {profile ? <CoinPill coins={profile.coins} /> : <View />}
    </View>
  );
}

// Cartão branco com filete verde à esquerda (estilo ficha de jogo)
export function WhiteCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// Barra de progresso
export function ProgressBar({ value, max, color = C.grass }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

// Escolha do estilo de partida: Arena clássica (assistir) ou Modo Craque (jogar os lances)
const MATCH_STYLES: { id: MatchStyle; label: string; sub: string }[] = [
  { id: 'classic', label: 'ARENA CLÁSSICA', sub: 'Escudos na arena giratória' },
  { id: 'craque', label: 'MODO CRAQUE', sub: 'Você decide os lances' },
];

export function MatchStyleToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const profile = useProfile();
  const current = profile?.matchStyle ?? 'classic';
  return (
    <View style={[styles.styleToggle, style]}>
      {MATCH_STYLES.map(opt => {
        const on = current === opt.id;
        return (
          <TouchableOpacity
            key={opt.id}
            activeOpacity={0.85}
            style={[styles.styleOpt, on && styles.styleOptOn]}
            onPress={() => {
              if (on) return;
              SoundManager.playClick();
              Vibration.vibrate(8);
              ProgressManager.setMatchStyle(opt.id);
            }}
          >
            <Text style={[styles.styleOptLabel, on && { color: C.yellowText }]}>{opt.label}</Text>
            <Text style={[styles.styleOptSub, on && { color: C.yellowText }]}>{opt.sub}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  styleToggle: {
    flexDirection: 'row',
    backgroundColor: C.cardStrong,
    borderRadius: 4,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: C.cardLine,
  },
  styleOpt: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 3, alignItems: 'center' },
  styleOptOn: { backgroundColor: C.yellow },
  styleOptLabel: { color: C.white, fontFamily: TITLE_FONT, fontSize: 17, letterSpacing: 0.5 },
  styleOptSub: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 11.5 },
  halfLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  centerCircle: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  edge: {
    marginTop: EDGE,
    borderRadius: 4,
  },
  face: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    overflow: 'hidden',
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: TITLE_FONT,
    letterSpacing: 1,
  },
  sublabel: {
    fontFamily: LABEL_FONT,
    fontSize: 12,
    letterSpacing: 0.5,
    opacity: 0.85,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.red,
    borderWidth: 2,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: C.white,
    fontSize: 11,
    fontWeight: '900',
  },
  title: {
    fontFamily: TITLE_FONT,
    color: C.white,
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  tag: {
    borderRadius: 3,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  tagText: {
    fontFamily: TITLE_FONT,
    fontSize: 17,
    letterSpacing: 0.5,
  },
  coinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#E8A900',
    borderWidth: 2,
    borderColor: '#FFF3B0',
  },
  xpTrack: {
    width: 56,
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  xpFill: {
    height: 5,
    backgroundColor: C.yellow,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 50,
    paddingBottom: 8,
  },
  topTitle: {
    fontSize: 26,
  },
  backBtn: {
    width: 42,
    height: 40,
    borderRadius: 4,
    backgroundColor: C.navy,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: SKEW }],
  },
  backText: {
    color: C.white,
    fontSize: 30,
    fontWeight: '900',
    marginTop: -4,
  },
  card: {
    backgroundColor: C.white,
    borderRadius: 6,
    padding: 14,
    borderLeftWidth: 5,
    borderLeftColor: C.grass,
  },
  barTrack: {
    height: 6,
    backgroundColor: '#E3E9EF',
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
  },
});
