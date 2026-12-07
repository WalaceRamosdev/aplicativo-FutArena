import React, { useEffect, useRef } from 'react';
import {
  Animated,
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
import { C, TITLE_FONT, TONES, ButtonTone } from '../theme';
import { levelFromXp, Profile } from '../progress';
import { SoundManager } from '../sound';

const EDGE = 5;

// Botão com relevo: a borda de baixo é mais escura e o botão afunda ao tocar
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
  tone?: ButtonTone;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  badge?: number;
}) {
  const press = useRef(new Animated.Value(0)).current;
  const t = TONES[tone];
  const pad = size === 'lg' ? 18 : size === 'sm' ? 9 : 14;
  const fontSize = size === 'lg' ? 22 : size === 'sm' ? 14 : 17;

  const animate = (to: number) =>
    Animated.timing(press, { toValue: to, duration: 70, useNativeDriver: true }).start();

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
      <View style={[styles.edge, { backgroundColor: t.edge, borderRadius: size === 'sm' ? 12 : 18 }]}>
        <Animated.View
          style={[
            styles.face,
            {
              backgroundColor: t.bg,
              paddingVertical: pad,
              borderRadius: size === 'sm' ? 12 : 18,
              transform: [{ translateY: press.interpolate({ inputRange: [0, 1], outputRange: [-EDGE, -1] }) }],
            },
          ]}
        >
          <View style={styles.row}>
            {icon ? <Text style={{ fontSize: fontSize + 2, marginRight: 8 }}>{icon}</Text> : null}
            <View style={{ alignItems: 'center', flexShrink: 1 }}>
              <Text style={[styles.label, { color: t.text, fontSize }]} numberOfLines={1}>
                {label}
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

// Título com a fonte esportiva e contorno escuro
export function TitleText({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

// Pílula de moedas que "pula" quando o valor muda
export function CoinPill({ coins, style }: { coins: number; style?: StyleProp<ViewStyle> }) {
  const bump = useRef(new Animated.Value(1)).current;
  const prev = useRef(coins);
  useEffect(() => {
    if (prev.current !== coins) {
      prev.current = coins;
      bump.setValue(1.25);
      Animated.spring(bump, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    }
  }, [coins]);
  return (
    <Animated.View style={[styles.pill, { backgroundColor: C.yellow, transform: [{ scale: bump }] }, style]}>
      <Text style={styles.pillIcon}>🪙</Text>
      <Text style={[styles.pillText, { color: C.yellowText }]}>{coins.toLocaleString('pt-BR')}</Text>
    </Animated.View>
  );
}

export function LevelPill({ xp }: { xp: number }) {
  const lv = levelFromXp(xp);
  const pct = Math.round((lv.current / lv.needed) * 100);
  return (
    <View style={[styles.pill, { backgroundColor: C.white, paddingRight: 12 }]}>
      <View style={styles.levelCircle}>
        <Text style={styles.levelNum}>{lv.level}</Text>
      </View>
      <View>
        <Text style={[styles.pillText, { color: C.ink, fontSize: 11 }]}>Nível {lv.level}</Text>
        <View style={styles.xpTrack}>
          <View style={[styles.xpFill, { width: `${pct}%` }]} />
        </View>
      </View>
    </View>
  );
}

// Barra do topo: nível, moedas e botão de voltar opcional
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
      {title ? <TitleText style={styles.topTitle}>{title}</TitleText> : null}
      {profile ? <CoinPill coins={profile.coins} /> : <View />}
    </View>
  );
}

// Cartão branco usado nas listas (missões, conquistas, loja)
export function WhiteCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// Barra de progresso verde
export function ProgressBar({ value, max, color = C.grass }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  edge: {
    paddingBottom: 0,
    marginTop: EDGE,
  },
  face: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: TITLE_FONT,
    letterSpacing: 0.5,
  },
  sublabel: {
    fontSize: 11,
    fontWeight: '700',
    opacity: 0.85,
    marginTop: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.coral,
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
    textShadowColor: 'rgba(8, 30, 80, 0.55)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
    gap: 6,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  pillIcon: {
    fontSize: 14,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '900',
  },
  levelCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNum: {
    color: C.white,
    fontFamily: TITLE_FONT,
    fontSize: 14,
  },
  xpTrack: {
    width: 64,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2EAF7',
    marginTop: 2,
    overflow: 'hidden',
  },
  xpFill: {
    height: 5,
    backgroundColor: C.purple,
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
    fontSize: 22,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#C9D8F0',
  },
  backText: {
    color: C.ink,
    fontSize: 30,
    fontWeight: '900',
    marginTop: -4,
  },
  card: {
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 14,
    borderBottomWidth: 4,
    borderBottomColor: '#C9D8F0',
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2EAF7',
    overflow: 'hidden',
  },
  barFill: {
    height: 8,
    borderRadius: 4,
  },
});
