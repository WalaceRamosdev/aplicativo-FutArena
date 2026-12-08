import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { C, TITLE_FONT, LABEL_FONT } from '../theme';
import { Team } from '../types';
import { SoundManager } from '../sound';
import {
  AttackKind,
  COL_NAME,
  DefenseKind,
  GoalTarget,
  KickOutcome,
  MomentKind,
  MOMENT_HINT,
  MOMENT_TITLE,
  finishGoalChance,
  isAttack,
  keeperDive,
  kickerCol,
  kickText,
  resolveRivalKick,
  resolveUserKick,
  timingSpeed,
  timingZone,
} from '../craque';

// ===================== Barra de tempo =====================
// Um cursor vai e volta. O jogador toca quando ele está na faixa verde.
// Precisão: dentro da faixa vale de 0,7 a 1; fora cai rápido até 0.
export function TimingBar({
  zone,
  speed,
  label,
  onHit,
}: {
  zone: number;
  speed: number;
  label: string;
  onHit: (quality: number) => void;
}) {
  const center = useMemo(() => 0.3 + Math.random() * 0.4, []);
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const start = Date.now();
    let id: number;
    const loop = () => {
      const t = (Date.now() - start) / speed;
      const phase = t % 2;
      const p = phase < 1 ? phase : 2 - phase;
      posRef.current = p;
      setPos(p);
      // Sem toque em 8 s: perdeu o tempo da jogada
      if (Date.now() - start > 8000 && !doneRef.current) {
        doneRef.current = true;
        onHit(0);
        return;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const hit = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const dist = Math.abs(posRef.current - center);
    const half = zone / 2;
    const q = dist <= half ? 0.7 + 0.3 * (1 - dist / half) : Math.max(0, 0.6 - (dist - half) * 2.5);
    Vibration.vibrate(q >= 0.7 ? 40 : 15);
    SoundManager.playCollision();
    onHit(q);
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={tb.track}>
        <View style={[tb.zone, { left: `${(center - zone / 2) * 100}%`, width: `${zone * 100}%` }]} />
        <View style={[tb.sweet, { left: `${center * 100}%` }]} />
        <View style={[tb.cursor, { left: `${pos * 100}%` }]} />
      </View>
      <Pressable onPressIn={hit} onPress={hit} style={({ pressed }) => [tb.btn, pressed && { transform: [{ scale: 0.97 }] }]}>
        <Text style={tb.btnText}>{label}</Text>
      </Pressable>
    </View>
  );
}

const tb = StyleSheet.create({
  track: {
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 4,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    overflow: 'hidden',
  },
  zone: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#3DDC6A' },
  sweet: { position: 'absolute', top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: '#FFFFFF' },
  cursor: {
    position: 'absolute',
    top: -2,
    bottom: -2,
    width: 8,
    marginLeft: -4,
    backgroundColor: C.yellow,
    borderWidth: 2,
    borderColor: C.navy,
  },
  btn: {
    backgroundColor: C.yellow,
    paddingVertical: 18,
    borderRadius: 6,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: C.yellowDark,
  },
  btnText: { fontFamily: TITLE_FONT, fontSize: 28, color: C.yellowText, letterSpacing: 1 },
});

// ===================== Gol (mira, pulo e animação) =====================
const GOAL_W = 280;
const GOAL_H = 112;
const colX = (col: number) => (GOAL_W / 3) * col + GOAL_W / 6;
const rowY = (row: number) => (row === 0 ? GOAL_H * 0.28 : GOAL_H * 0.74);

function GoalFrame({
  children,
  keeperColor,
  keeperAnim,
  diveCol,
}: {
  children?: React.ReactNode;
  keeperColor: string;
  keeperAnim?: Animated.Value;
  diveCol?: number | null;
}) {
  const dx = diveCol == null ? 0 : colX(diveCol) - colX(1);
  const translateX = keeperAnim ? keeperAnim.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) : 0;
  const rotate = keeperAnim
    ? keeperAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', diveCol === 0 ? '-70deg' : diveCol === 2 ? '70deg' : '0deg'] })
    : '0deg';
  return (
    <View style={gf.wrap}>
      <View style={gf.goal}>
        {/* Rede */}
        {[1, 2, 3, 4, 5, 6, 7].map(i => (
          <View key={`v${i}`} style={[gf.netV, { left: (GOAL_W / 8) * i }]} />
        ))}
        {[1, 2, 3].map(i => (
          <View key={`h${i}`} style={[gf.netH, { top: (GOAL_H / 4) * i }]} />
        ))}
        {/* Goleiro */}
        <Animated.View
          pointerEvents="none"
          style={[gf.keeper, { backgroundColor: keeperColor, transform: [{ translateX }, { rotate }] }]}
        >
          <View style={gf.keeperHead} />
          <View style={gf.gloveL} />
          <View style={gf.gloveR} />
        </Animated.View>
        {children}
      </View>
      <View style={gf.line} />
    </View>
  );
}

const gf = StyleSheet.create({
  wrap: { alignItems: 'center' },
  goal: {
    width: GOAL_W,
    height: GOAL_H,
    borderWidth: 5,
    borderBottomWidth: 0,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'visible',
  },
  netV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  netH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  line: { width: GOAL_W + 16, height: 3, backgroundColor: 'rgba(255,255,255,0.8)' },
  keeper: {
    position: 'absolute',
    left: GOAL_W / 2 - 14,
    bottom: 0,
    width: 28,
    height: 54,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: C.navy,
  },
  keeperHead: {
    position: 'absolute',
    top: -16,
    left: 5,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#F1C27D',
    borderWidth: 2,
    borderColor: C.navy,
  },
  gloveL: { position: 'absolute', top: 2, left: -13, width: 12, height: 12, borderRadius: 3, backgroundColor: C.yellow, borderWidth: 1.5, borderColor: C.navy },
  gloveR: { position: 'absolute', top: 2, right: -13, width: 12, height: 12, borderRadius: 3, backgroundColor: C.yellow, borderWidth: 1.5, borderColor: C.navy },
});

// Animação do chute: bola vai até o alvo e o goleiro pula
function KickReplay({
  target,
  dive,
  outcome,
  keeperColor,
}: {
  target: GoalTarget;
  dive: 0 | 1 | 2;
  outcome: KickOutcome;
  keeperColor: string;
}) {
  const ball = useRef(new Animated.Value(0)).current;
  const keeper = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(ball, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(keeper, { toValue: 1, duration: 360, delay: 60, useNativeDriver: true }),
    ]).start();
  }, []);
  // Bola para fora sobe por cima do travessão; na trave para na quina
  let endX = colX(target.col);
  let endY = rowY(target.row);
  if (outcome === 'fora') endY = -30;
  if (outcome === 'trave') endX = target.col === 0 ? 4 : target.col === 2 ? GOAL_W - 4 : endX;
  if (outcome === 'barreira') endY = GOAL_H + 40;
  if (outcome === 'defesa') {
    endX = colX(dive);
    endY = GOAL_H * 0.55;
  }
  const startX = GOAL_W / 2;
  const startY = GOAL_H + 90;
  return (
    <GoalFrame keeperColor={keeperColor} keeperAnim={keeper} diveCol={dive}>
      <Animated.Text
        style={[
          rp.ball,
          {
            transform: [
              { translateX: ball.interpolate({ inputRange: [0, 1], outputRange: [startX - 12, endX - 12] }) },
              { translateY: ball.interpolate({ inputRange: [0, 1], outputRange: [startY - 12, endY - 12] }) },
              { scale: ball.interpolate({ inputRange: [0, 1], outputRange: [1.4, 0.9] }) },
            ],
          },
        ]}
      >
        ⚽
      </Animated.Text>
    </GoalFrame>
  );
}

const rp = StyleSheet.create({
  ball: { position: 'absolute', left: 0, top: 0, fontSize: 22 },
});

// Mira: 6 alvos no gol (chute) ou 3 colunas (pulo do goleiro)
function GoalPicker({
  mode,
  keeperColor,
  onPick,
}: {
  mode: 'kick' | 'dive';
  keeperColor: string;
  onPick: (t: GoalTarget) => void;
}) {
  const cells: GoalTarget[] =
    mode === 'kick'
      ? [
          { col: 0, row: 0 },
          { col: 1, row: 0 },
          { col: 2, row: 0 },
          { col: 0, row: 1 },
          { col: 1, row: 1 },
          { col: 2, row: 1 },
        ]
      : [
          { col: 0, row: 1 },
          { col: 1, row: 1 },
          { col: 2, row: 1 },
        ];
  return (
    <GoalFrame keeperColor={keeperColor}>
      {cells.map(c => {
        const w = GOAL_W / 3 - 10;
        const h = mode === 'kick' ? GOAL_H / 2 - 10 : GOAL_H - 14;
        const left = (GOAL_W / 3) * c.col + 5 - 5;
        const top = mode === 'kick' ? (c.row === 0 ? 3 : GOAL_H / 2 + 1) : 3;
        return (
          <TouchableOpacity
            key={`${c.col}${c.row}`}
            activeOpacity={0.6}
            onPress={() => {
              SoundManager.playClick();
              Vibration.vibrate(10);
              onPick(c);
            }}
            style={[gp.cell, { left, top, width: w, height: h }]}
          >
            <Text style={gp.cellText}>{mode === 'kick' ? '◎' : c.col === 0 ? '⟵' : c.col === 2 ? '⟶' : '•'}</Text>
          </TouchableOpacity>
        );
      })}
    </GoalFrame>
  );
}

const gp = StyleSheet.create({
  cell: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255, 210, 63, 0.9)',
    borderStyle: 'dashed',
    borderRadius: 4,
    backgroundColor: 'rgba(255, 210, 63, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellText: { color: C.yellow, fontSize: 22, fontWeight: '900' },
});

// ===================== Cobranças =====================
export interface UserKickResult {
  outcome: KickOutcome;
  quality: number;
  col: number;
}

// Cobrança do jogador: escolhe o canto, acerta a força, vê o replay
export function UserKick({
  isFreeKick,
  edge,
  stamina,
  keeperMania,
  lastUserCol,
  oppKeeperColor,
  teamName,
  onDone,
}: {
  isFreeKick: boolean;
  edge: number;
  stamina: number;
  keeperMania: 0 | 1 | 2;
  lastUserCol: number | null;
  oppKeeperColor: string;
  teamName: string;
  onDone: (r: UserKickResult) => void;
}) {
  const [target, setTarget] = useState<GoalTarget | null>(null);
  const [result, setResult] = useState<{ outcome: KickOutcome; dive: 0 | 1 | 2; q: number } | null>(null);

  useEffect(() => {
    if (!result || !target) return;
    if (result.outcome === 'gol') {
      SoundManager.playGoal();
      Vibration.vibrate([0, 120, 80, 200]);
    } else {
      SoundManager.playWhistle();
    }
    const t = setTimeout(() => onDone({ outcome: result.outcome, quality: result.q, col: target.col }), 1700);
    return () => clearTimeout(t);
  }, [result]);

  if (result && target) {
    return (
      <View style={{ gap: 12, alignItems: 'center' }}>
        <KickReplay target={target} dive={result.dive} outcome={result.outcome} keeperColor={oppKeeperColor} />
        <Text style={[ov.resultText, { color: result.outcome === 'gol' ? C.yellow : C.white }]}>
          {result.outcome === 'gol' ? 'GOOOOL!' : kickText(result.outcome, true, teamName)}
        </Text>
      </View>
    );
  }

  if (!target) {
    return (
      <View style={{ gap: 10, alignItems: 'center' }}>
        <Text style={ov.step}>1. ESCOLHA O CANTO</Text>
        <GoalPicker mode="kick" keeperColor={oppKeeperColor} onPick={setTarget} />
        <Text style={ov.small}>Canto alto é mais difícil de defender, mas pode ir por cima.</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={ov.step}>
        2. ACERTE A FORÇA · {COL_NAME[target.col].toUpperCase()} {target.row === 0 ? 'ALTO' : 'BAIXO'}
      </Text>
      <TimingBar
        zone={timingZone('forca', edge, stamina)}
        speed={timingSpeed(edge)}
        label="BATER!"
        onHit={q => {
          const dive = keeperDive(keeperMania, lastUserCol);
          setResult({ outcome: resolveUserKick(target, q, dive, isFreeKick), dive, q });
        }}
      />
    </View>
  );
}

// Chute do rival: o jogador escolhe para onde o goleiro pula
export function RivalKick({
  isPenalty,
  kickerMania,
  showHint,
  userKeeperColor,
  teamName,
  onDone,
}: {
  isPenalty: boolean;
  kickerMania: 0 | 1 | 2;
  showHint: boolean;
  userKeeperColor: string;
  teamName: string;
  onDone: (outcome: KickOutcome, dive: number) => void;
}) {
  const [res, setRes] = useState<{ outcome: KickOutcome; dive: 0 | 1 | 2; col: 0 | 1 | 2 } | null>(null);

  useEffect(() => {
    if (!res) return;
    if (res.outcome === 'gol') SoundManager.playGoal();
    else {
      SoundManager.playWhistle();
      Vibration.vibrate([0, 80, 60, 80]);
    }
    const t = setTimeout(() => onDone(res.outcome, res.dive), 1700);
    return () => clearTimeout(t);
  }, [res]);

  if (res) {
    return (
      <View style={{ gap: 12, alignItems: 'center' }}>
        <KickReplay target={{ col: res.col, row: 1 }} dive={res.dive} outcome={res.outcome} keeperColor={userKeeperColor} />
        <Text style={[ov.resultText, { color: res.outcome === 'gol' ? C.red : C.yellow }]}>
          {res.outcome === 'gol' ? `GOL DO ${teamName.toUpperCase()}` : res.outcome === 'defesa' ? 'DEFENDEU!' : kickText(res.outcome, false, teamName)}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 10, alignItems: 'center' }}>
      <Text style={ov.step}>PULE PARA DEFENDER</Text>
      {showHint && (
        <Text style={ov.hint}>Olheiro: o batedor costuma chutar no {COL_NAME[kickerMania]}.</Text>
      )}
      <GoalPicker
        mode="dive"
        keeperColor={userKeeperColor}
        onPick={t => {
          const col = kickerCol(kickerMania);
          setRes({ outcome: resolveRivalKick(t.col, col, isPenalty), dive: t.col, col });
        }}
      />
    </View>
  );
}

// ===================== Lance decisivo completo =====================
export interface MomentResult {
  kind: MomentKind;
  userWon: boolean; // o jogador levou a melhor no lance
  goal: 'user' | 'rival' | null;
  text: string; // narração do lance
  quality: number; // 0-1 (vira nota)
  penaltySave?: boolean;
  userCol?: number; // canto escolhido (o goleiro rival aprende)
}

type ShotKind = 'chute' | 'drible' | 'toque';

export function MomentOverlay({
  kind,
  minute,
  userTeam,
  oppTeam,
  edge,
  stamina,
  keeperMania,
  kickerMania,
  lastUserCol,
  showKickerHint,
  onDone,
}: {
  kind: MomentKind;
  minute: number;
  userTeam: Team;
  oppTeam: Team;
  edge: number;
  stamina: number;
  keeperMania: 0 | 1 | 2;
  kickerMania: 0 | 1 | 2;
  lastUserCol: number | null;
  showKickerHint: boolean;
  onDone: (r: MomentResult) => void;
}) {
  const [stage, setStage] = useState<'intro' | 'play'>('intro');
  const [shot, setShot] = useState<ShotKind | null>(kind === 'contra_ataque' ? null : 'chute');
  const [final, setFinal] = useState<MomentResult | null>(null);
  const pop = useRef(new Animated.Value(0.6)).current;
  const attack = isAttack(kind);

  useEffect(() => {
    SoundManager.playWhistle();
    Vibration.vibrate([0, 60, 50, 60]);
    Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, []);

  // Resultado de barra (finalização ou bote) mostrado por 1,6 s antes de fechar
  useEffect(() => {
    if (!final) return;
    if (final.goal === 'user') {
      SoundManager.playGoal();
      Vibration.vibrate([0, 120, 80, 200]);
    } else if (final.goal === 'rival') SoundManager.playGoal();
    const t = setTimeout(() => onDone(final), 1600);
    return () => clearTimeout(t);
  }, [final]);

  const user = userTeam.shortName;
  const opp = oppTeam.shortName;

  const finishShot = (q: number, how: ShotKind | 'longe') => {
    const goal = Math.random() < finishGoalChance(q, edge, stamina, how);
    const missText =
      q < 0.3
        ? `${user} erra o tempo da bola e a chance se perde.`
        : how === 'toque'
          ? `O passe do ${user} é cortado na hora H!`
          : `O goleiro do ${opp} faz grande defesa!`;
    setFinal({
      kind,
      userWon: goal,
      goal: goal ? 'user' : null,
      text: goal
        ? how === 'drible'
          ? `GOL do ${user}! Driblou o zagueiro e tocou no canto!`
          : how === 'toque'
            ? `GOL do ${user}! Passe na medida e o companheiro só empurra!`
            : how === 'longe'
              ? `GOLAÇO do ${user}! Bomba de fora da área!`
              : `GOL do ${user}! Finalização perfeita!`
        : missText,
      quality: q,
    });
  };

  const finishTackle = (q: number) => {
    if (q >= 0.7) {
      setFinal({ kind, userWon: true, goal: null, text: `Bote perfeito! A defesa do ${user} rouba a bola.`, quality: q });
      return;
    }
    const goal = Math.random() < 0.55 - q * 0.35;
    setFinal({
      kind,
      userWon: !goal,
      goal: goal ? 'rival' : null,
      text: goal ? `GOL do ${opp}. O bote chegou atrasado.` : `O ${opp} passa, mas finaliza para fora. Ufa!`,
      quality: q,
    });
  };

  const body = () => {
    if (final) {
      return (
        <Text
          style={[
            ov.resultText,
            { color: final.goal === 'user' ? C.yellow : final.goal === 'rival' ? C.red : C.white },
          ]}
        >
          {final.goal === 'user' ? 'GOOOOL!' : final.goal === 'rival' ? 'GOL DO RIVAL' : final.userWon ? 'BOA!' : 'QUASE!'}
          {'\n'}
          <Text style={ov.resultSub}>{final.text}</Text>
        </Text>
      );
    }

    if (kind === 'falta' || kind === 'penalti_favor') {
      return (
        <UserKick
          isFreeKick={kind === 'falta'}
          edge={edge}
          stamina={stamina}
          keeperMania={keeperMania}
          lastUserCol={lastUserCol}
          oppKeeperColor={oppTeam.primaryColor}
          teamName={user}
          onDone={r =>
            onDone({
              kind,
              userWon: r.outcome === 'gol',
              goal: r.outcome === 'gol' ? 'user' : null,
              text: r.outcome === 'gol' ? `GOL do ${user}! ${kind === 'falta' ? 'Falta cobrada com perfeição!' : 'Pênalti convertido!'}` : kickText(r.outcome, true, user),
              quality: r.outcome === 'gol' ? Math.max(0.75, r.quality) : r.quality * 0.6,
              userCol: r.col,
            })
          }
        />
      );
    }

    if (kind === 'goleiro' || kind === 'penalti_contra') {
      return (
        <RivalKick
          isPenalty={kind === 'penalti_contra'}
          kickerMania={kickerMania}
          showHint={showKickerHint}
          userKeeperColor={userTeam.primaryColor}
          teamName={opp}
          onDone={outcome =>
            onDone({
              kind,
              userWon: outcome !== 'gol',
              goal: outcome === 'gol' ? 'rival' : null,
              text:
                outcome === 'gol'
                  ? `GOL do ${opp}. ${kind === 'penalti_contra' ? 'Pênalti convertido.' : 'Não deu para o goleiro.'}`
                  : outcome === 'defesa'
                    ? `DEFESAÇA do goleiro do ${user}!`
                    : kickText(outcome, false, opp),
              quality: outcome === 'defesa' ? 1 : outcome === 'gol' ? 0.25 : 0.7,
              penaltySave: kind === 'penalti_contra' && outcome === 'defesa',
            })
          }
        />
      );
    }

    if (kind === 'desarme') {
      return (
        <TimingBar zone={timingZone('bote', edge, stamina)} speed={timingSpeed(edge)} label="DAR O BOTE!" onHit={finishTackle} />
      );
    }

    if (kind === 'chute_longe') {
      return (
        <TimingBar zone={timingZone('chute', edge, stamina) * 0.85} speed={timingSpeed(edge)} label="SOLTAR A BOMBA!" onHit={q => finishShot(q, 'longe')} />
      );
    }

    // Contra-ataque: primeiro escolhe a jogada
    if (!shot) {
      const opts: { id: ShotKind; title: string; desc: string }[] = [
        { id: 'chute', title: 'CHUTAR', desc: 'Faixa média, chance boa' },
        { id: 'drible', title: 'DRIBLAR', desc: 'Faixa estreita, chance alta' },
        { id: 'toque', title: 'TOCAR', desc: 'Faixa larga, chance menor' },
      ];
      return (
        <View style={{ gap: 10 }}>
          {opts.map(o => (
            <TouchableOpacity
              key={o.id}
              activeOpacity={0.8}
              style={ov.choice}
              onPress={() => {
                SoundManager.playClick();
                setShot(o.id);
              }}
            >
              <Text style={ov.choiceTitle}>{o.title}</Text>
              <Text style={ov.choiceDesc}>{o.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>
      );
    }

    return (
      <TimingBar
        zone={timingZone(shot, edge, stamina)}
        speed={timingSpeed(edge)}
        label={shot === 'drible' ? 'DRIBLAR!' : shot === 'toque' ? 'TOCAR!' : 'CHUTAR!'}
        onHit={q => finishShot(q, shot)}
      />
    );
  };

  return (
    <View style={ov.overlay}>
      <Animated.View style={[ov.card, { borderColor: attack ? C.yellow : C.red, transform: [{ scale: pop }] }]}>
        <View style={[ov.tag, { backgroundColor: attack ? C.yellow : C.red }]}>
          <Text style={[ov.tagText, { color: attack ? C.yellowText : C.white }]}>
            {minute}' · {attack ? userTeam.shortName : oppTeam.shortName} {attack ? 'ATACA' : 'ATACA VOCÊ'}
          </Text>
        </View>
        <Text style={ov.title}>{MOMENT_TITLE[kind]}</Text>
        {stage === 'intro' ? (
          <View style={{ gap: 14 }}>
            <Text style={ov.hint}>{MOMENT_HINT[kind]}</Text>
            <Pressable
              onPress={() => {
                SoundManager.playClick();
                setStage('play');
              }}
              style={({ pressed }) => [tb.btn, pressed && { transform: [{ scale: 0.97 }] }]}
            >
              <Text style={tb.btnText}>VAI!</Text>
            </Pressable>
          </View>
        ) : (
          body()
        )}
      </Animated.View>
    </View>
  );
}

export const ov = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(4, 22, 10, 0.88)',
    justifyContent: 'center',
    paddingHorizontal: 16,
    zIndex: 50,
  },
  card: {
    backgroundColor: C.navy,
    borderRadius: 8,
    borderWidth: 3,
    padding: 18,
    gap: 12,
  },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 3, transform: [{ skewX: '-8deg' }] },
  tagText: { fontFamily: TITLE_FONT, fontSize: 15, letterSpacing: 0.5 },
  title: { color: C.white, fontFamily: TITLE_FONT, fontSize: 38, letterSpacing: 1 },
  hint: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 15, textAlign: 'center' },
  step: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 18, letterSpacing: 0.5, textAlign: 'center' },
  small: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 12.5, textAlign: 'center' },
  resultText: { fontFamily: TITLE_FONT, fontSize: 40, textAlign: 'center' },
  resultSub: { fontFamily: LABEL_FONT, fontSize: 16, color: C.white },
  choice: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  choiceTitle: { color: C.white, fontFamily: TITLE_FONT, fontSize: 24 },
  choiceDesc: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 13 },
});

// ===================== Disputa de pênaltis =====================
export interface ShootoutResult {
  user: number;
  rival: number;
  saves: number;
}

type Kick = 'gol' | 'erro';

export function ShootoutOverlay({
  userTeam,
  oppTeam,
  edge,
  keeperMania,
  kickerMania,
  onDone,
}: {
  userTeam: Team;
  oppTeam: Team;
  edge: number;
  keeperMania: 0 | 1 | 2;
  kickerMania: 0 | 1 | 2;
  onDone: (r: ShootoutResult) => void;
}) {
  const [userKicks, setUserKicks] = useState<Kick[]>([]);
  const [rivalKicks, setRivalKicks] = useState<Kick[]>([]);
  const [turn, setTurn] = useState<'user' | 'rival'>('user');
  const [saves, setSaves] = useState(0);
  const [lastCol, setLastCol] = useState<number | null>(null);
  const [round, setRound] = useState(0); // força remontar a cobrança
  const [finished, setFinished] = useState<ShootoutResult | null>(null);

  const goals = (k: Kick[]) => k.filter(x => x === 'gol').length;

  // Decide se a disputa já terminou
  const decided = (u: Kick[], r: Kick[]) => {
    const ug = goals(u);
    const rg = goals(r);
    if (u.length <= 5 && r.length <= 5) {
      const uLeft = 5 - u.length;
      const rLeft = 5 - r.length;
      if (ug > rg + rLeft || rg > ug + uLeft) return true;
      if (u.length === 5 && r.length === 5) return ug !== rg;
      return false;
    }
    // Morte súbita: decide quando os dois bateram a mesma quantidade
    return u.length === r.length && ug !== rg;
  };

  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => onDone(finished), 2200);
    return () => clearTimeout(t);
  }, [finished]);

  const afterKick = (u: Kick[], r: Kick[], nextTurn: 'user' | 'rival', sv: number) => {
    if (decided(u, r)) {
      setFinished({ user: goals(u), rival: goals(r), saves: sv });
      return;
    }
    setTurn(nextTurn);
    setRound(x => x + 1);
  };

  const dots = (k: Kick[]) => {
    const total = Math.max(5, k.length);
    return (
      <View style={so.dots}>
        {Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            style={[so.dot, k[i] === 'gol' && { backgroundColor: '#3DDC6A' }, k[i] === 'erro' && { backgroundColor: C.red }]}
          />
        ))}
      </View>
    );
  };

  return (
    <View style={ov.overlay}>
      <View style={[ov.card, { borderColor: C.yellow }]}>
        <Text style={ov.title}>DISPUTA DE PÊNALTIS</Text>
        <View style={so.board}>
          <View style={so.boardRow}>
            <Text style={so.team} numberOfLines={1}>{userTeam.shortName}</Text>
            {dots(userKicks)}
            <Text style={so.score}>{goals(userKicks)}</Text>
          </View>
          <View style={so.boardRow}>
            <Text style={so.team} numberOfLines={1}>{oppTeam.shortName}</Text>
            {dots(rivalKicks)}
            <Text style={so.score}>{goals(rivalKicks)}</Text>
          </View>
        </View>

        {finished ? (
          <Text style={[ov.resultText, { color: finished.user > finished.rival ? C.yellow : C.white }]}>
            {finished.user > finished.rival ? `${userTeam.shortName} VENCE NOS PÊNALTIS!` : `${oppTeam.shortName} VENCE NOS PÊNALTIS`}
          </Text>
        ) : turn === 'user' ? (
          <UserKick
            key={`u${round}`}
            isFreeKick={false}
            edge={edge}
            stamina={100}
            keeperMania={keeperMania}
            lastUserCol={lastCol}
            oppKeeperColor={oppTeam.primaryColor}
            teamName={userTeam.shortName}
            onDone={r => {
              setLastCol(r.col);
              const u = [...userKicks, r.outcome === 'gol' ? 'gol' : 'erro'] as Kick[];
              setUserKicks(u);
              afterKick(u, rivalKicks, 'rival', saves);
            }}
          />
        ) : (
          <RivalKick
            key={`r${round}`}
            isPenalty
            kickerMania={kickerMania}
            showHint={rivalKicks.length >= 2}
            userKeeperColor={userTeam.primaryColor}
            teamName={oppTeam.shortName}
            onDone={outcome => {
              const sv = outcome === 'defesa' ? saves + 1 : saves;
              setSaves(sv);
              const r = [...rivalKicks, outcome === 'gol' ? 'gol' : 'erro'] as Kick[];
              setRivalKicks(r);
              afterKick(userKicks, r, 'user', sv);
            }}
          />
        )}
      </View>
    </View>
  );
}

const so = StyleSheet.create({
  board: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 6, padding: 10, gap: 6 },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  team: { color: C.white, fontFamily: TITLE_FONT, fontSize: 17, width: 70 },
  dots: { flex: 1, flexDirection: 'row', gap: 5, flexWrap: 'wrap' },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' },
  score: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 24, width: 26, textAlign: 'right' },
});

export type { AttackKind, DefenseKind };
