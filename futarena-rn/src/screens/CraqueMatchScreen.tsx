import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, SKY_GRADIENT, TITLE_FONT, LABEL_FONT } from '../theme';
import { Team } from '../types';
import { TeamShield } from './SelectionScreen';
import { GameButton, WhiteCard } from '../components/ui';
import { SoundManager } from '../sound';
import { useProfile, CraqueStats } from '../progress';
import { getEquippedStyle } from '../cosmetics';
import {
  CARDS,
  CardId,
  MomentKind,
  NARRATION,
  TACTICS,
  Tactic,
  autoGoalChance,
  chanceRates,
  clamp,
  pickAttackKind,
  pickDefenseKind,
  qualityToRating,
} from '../craque';
import { MomentOverlay, MomentResult, ShootoutOverlay, ShootoutResult } from '../components/craqueGames';

export interface CraqueExtra {
  stats: CraqueStats;
  rating: number; // nota média dos lances (4 a 10)
  penalties?: [number, number]; // na ordem time1 x time2
  prediction?: 'acertou' | 'errou' | null;
}

interface Props {
  team1: Team;
  team2: Team;
  team1Ovr: number;
  team2Ovr: number;
  userSide: 1 | 2; // de que lado está o time do jogador
  allowShootout: boolean; // empate vai para os pênaltis (partida rápida)
  onMatchFinish: (
    score1: number,
    score2: number,
    logs: string[],
    wasTurnaround: boolean,
    hadLateGoal: boolean,
    extra?: CraqueExtra
  ) => void;
  onCancel: () => void;
}

type Phase = 'pre' | 'live' | 'halftime' | 'shootout' | 'end';
type Guess = 'vitoria' | 'empate' | 'derrota';

const MAX_MOMENTS = 7; // lances interativos por partida
const MOMENT_GAP = 5; // minutos mínimos entre lances interativos
const SUBS = 3;
const SUB_GAIN = 25;
const PREDICTION_BONUS = 40;

const { width } = Dimensions.get('window');
const PITCH_W = Math.min(width - 32, 420);
const PITCH_H = 118;

interface Sim {
  minute: number;
  stoppage: number;
  userGoals: number;
  oppGoals: number;
  tactic: Tactic;
  oppTactic: Tactic;
  stamina: number;
  subsLeft: number;
  pressure: number; // -100 (rival no ataque) a 100 (jogador no ataque)
  possSum: number;
  possN: number;
  userShots: number;
  oppShots: number;
  momentsTotal: number;
  momentsWon: number;
  lastMomentMin: number;
  penaltySaves: number;
  ratings: number[];
  lastUserCol: number | null;
  torcidaUntil: number;
  muralha: boolean;
  minDiff: number;
  maxDiff: number;
  goalMinutes: number[];
  tiredWarned: boolean;
}

function newSim(): Sim {
  return {
    minute: 0,
    stoppage: 0,
    userGoals: 0,
    oppGoals: 0,
    tactic: 'equilibrado',
    oppTactic: 'equilibrado',
    stamina: 100,
    subsLeft: SUBS,
    pressure: 0,
    possSum: 0,
    possN: 0,
    userShots: 0,
    oppShots: 0,
    momentsTotal: 0,
    momentsWon: 0,
    lastMomentMin: -10,
    penaltySaves: 0,
    ratings: [],
    lastUserCol: null,
    torcidaUntil: -1,
    muralha: false,
    minDiff: 0,
    maxDiff: 0,
    goalMinutes: [],
    tiredWarned: false,
  };
}

export default function CraqueMatchScreen({ team1, team2, team1Ovr, team2Ovr, userSide, allowShootout, onMatchFinish, onCancel }: Props) {
  const profile = useProfile();
  const celebration = getEquippedStyle('celebration', profile?.equipped.celebration).celebration!;
  const board = getEquippedStyle('scoreboard', profile?.equipped.scoreboard).scoreboard!;

  const userTeam = userSide === 1 ? team1 : team2;
  const oppTeam = userSide === 1 ? team2 : team1;
  const userOvr = userSide === 1 ? team1Ovr : team2Ovr;
  const oppOvr = userSide === 1 ? team2Ovr : team1Ovr;
  const edge = userOvr - oppOvr;

  // Manias do adversário: o goleiro tem lado preferido, o batedor tem canto preferido
  const keeperMania = useMemo(() => Math.floor(Math.random() * 3) as 0 | 1 | 2, []);
  const kickerMania = useMemo(() => Math.floor(Math.random() * 3) as 0 | 1 | 2, []);

  const [phase, setPhase] = useState<Phase>('pre');
  const [guess, setGuess] = useState<Guess | null>(null);
  const [card, setCard] = useState<CardId | null>(null);
  const [cardUsed, setCardUsed] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [moment, setMoment] = useState<{ kind: MomentKind; minute: number } | null>(null);
  const [goalFlash, setGoalFlash] = useState<{ team: Team; text: string } | null>(null);
  const [, setTick] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [penalties, setPenalties] = useState<ShootoutResult | null>(null);

  const sim = useRef<Sim>(newSim()).current;
  const logsRef = useRef<string[]>([]);
  const phaseRef = useRef<Phase>('pre');
  const momentRef = useRef(false);
  const flashRef = useRef(false);
  const ballX = useRef(new Animated.Value(PITCH_W / 2)).current;
  const ballY = useRef(new Animated.Value(PITCH_H / 2)).current;

  phaseRef.current = phase;
  momentRef.current = moment !== null;
  flashRef.current = goalFlash !== null;

  useEffect(() => {
    SoundManager.init();
    return () => SoundManager.stopCrowd();
  }, []);

  const addLog = (text: string) => {
    const min = sim.minute > 90 ? `90+${sim.minute - 90}` : `${sim.minute}`;
    logsRef.current = [...logsRef.current, `${min}' ${text}`];
    setLogs(logsRef.current);
  };

  const moveBall = (pressure: number) => {
    const x = PITCH_W / 2 + (pressure / 100) * (PITCH_W / 2 - 22);
    const y = PITCH_H / 2 + (Math.random() - 0.5) * (PITCH_H - 40);
    Animated.parallel([
      Animated.timing(ballX, { toValue: x, duration: 450, useNativeDriver: true }),
      Animated.timing(ballY, { toValue: y, duration: 450, useNativeDriver: true }),
    ]).start();
  };

  const registerGoal = (side: 'user' | 'rival', text: string, showFlash: boolean) => {
    if (side === 'user') sim.userGoals++;
    else sim.oppGoals++;
    const diff = sim.userGoals - sim.oppGoals;
    sim.minDiff = Math.min(sim.minDiff, diff);
    sim.maxDiff = Math.max(sim.maxDiff, diff);
    sim.goalMinutes.push(sim.minute);
    sim.pressure = 0;
    moveBall(0);
    addLog(`⚽ ${text} (${sim.userGoals} x ${sim.oppGoals})`);
    if (showFlash) {
      SoundManager.playGoal();
      Vibration.vibrate([0, 150, 100, 250]);
      flashRef.current = true;
      setGoalFlash({ team: side === 'user' ? userTeam : oppTeam, text });
      setTimeout(() => setGoalFlash(null), 1800);
    }
    setTick(t => t + 1);
  };

  const canMoment = () => sim.momentsTotal < MAX_MOMENTS && sim.minute - sim.lastMomentMin >= MOMENT_GAP;

  const openMoment = (kind: MomentKind) => {
    sim.lastMomentMin = sim.minute;
    momentRef.current = true;
    setMoment({ kind, minute: sim.minute });
  };

  const userChance = () => {
    sim.userShots++;
    sim.pressure = 85;
    moveBall(85);
    if (canMoment()) {
      openMoment(pickAttackKind());
      return;
    }
    if (Math.random() < autoGoalChance(edge, true, sim.stamina)) {
      registerGoal('user', NARRATION.autoGoal(userTeam.shortName), true);
    } else {
      addLog(NARRATION.autoMiss(userTeam.shortName));
    }
  };

  const rivalChance = () => {
    if (sim.muralha) {
      sim.muralha = false;
      addLog(`🧱 A muralha do ${userTeam.shortName} segura o ataque do ${oppTeam.shortName}!`);
      return;
    }
    sim.oppShots++;
    sim.pressure = -85;
    moveBall(-85);
    if (canMoment()) {
      openMoment(pickDefenseKind());
      return;
    }
    if (Math.random() < autoGoalChance(edge, false, sim.stamina)) {
      registerGoal('rival', NARRATION.autoGoal(oppTeam.shortName), true);
    } else {
      addLog(NARRATION.autoMiss(oppTeam.shortName));
    }
  };

  const finishMatch = (pen: ShootoutResult | null) => {
    setPhase('end');
    SoundManager.stopCrowd();
    const ug = sim.userGoals;
    const og = sim.oppGoals;
    const userWon = ug > og;
    const oppWon = og > ug;
    const wasTurnaround = (userWon && sim.minDiff < 0) || (oppWon && sim.maxDiff > 0);
    const hadLateGoal = sim.goalMinutes.some(m => m >= 80);
    const outcome: Guess = userWon ? 'vitoria' : oppWon ? 'derrota' : 'empate';
    const predictionBonus = guess && guess === outcome ? PREDICTION_BONUS : 0;
    const rating = sim.ratings.length
      ? Math.round((sim.ratings.reduce((s, r) => s + r, 0) / sim.ratings.length) * 10) / 10
      : 6;
    const extra: CraqueExtra = {
      stats: {
        momentsWon: sim.momentsWon,
        momentsTotal: sim.momentsTotal,
        penaltySaves: sim.penaltySaves + (pen?.saves ?? 0),
        shootoutWon: pen ? pen.user > pen.rival : undefined,
        predictionBonus,
      },
      rating,
      penalties: pen ? (userSide === 1 ? [pen.user, pen.rival] : [pen.rival, pen.user]) : undefined,
      prediction: guess ? (predictionBonus > 0 ? 'acertou' : 'errou') : null,
    };
    const s1 = userSide === 1 ? ug : og;
    const s2 = userSide === 1 ? og : ug;
    setTimeout(() => onMatchFinish(s1, s2, logsRef.current, wasTurnaround, hadLateGoal, extra), 1400);
  };

  const endRegulation = () => {
    SoundManager.playWhistle();
    Vibration.vibrate([0, 150, 100, 150, 100, 450]);
    addLog(`🏁 Fim de jogo: ${userTeam.shortName} ${sim.userGoals} x ${sim.oppGoals} ${oppTeam.shortName}.`);
    if (allowShootout && sim.userGoals === sim.oppGoals) {
      addLog('🥅 Empate! A decisão vai para os pênaltis!');
      setPhase('shootout');
      return;
    }
    finishMatch(null);
  };

  // Um minuto de jogo
  const step = () => {
    if (phaseRef.current !== 'live' || momentRef.current || flashRef.current) return;
    sim.minute++;
    const torcida = sim.minute <= sim.torcidaUntil;
    const tac = TACTICS[sim.tactic];
    sim.stamina = clamp(sim.stamina - tac.drain * (torcida ? 0.4 : 1), 0, 100);

    if (sim.stamina < 35 && !sim.tiredWarned) {
      sim.tiredWarned = true;
      addLog(`🥵 ${NARRATION.tired(userTeam.shortName)}`);
    }
    if (torcida && sim.minute === sim.torcidaUntil) addLog('📣 A torcida baixa o volume. Fim da pressão.');

    // Rival muda de postura conforme o placar
    const diff = sim.userGoals - sim.oppGoals;
    let oppTac: Tactic = 'equilibrado';
    if (sim.minute >= 60 && diff > 0) oppTac = 'ataque';
    else if (sim.minute >= 70 && diff < 0) oppTac = 'retranca';
    if (oppTac !== sim.oppTactic) {
      sim.oppTactic = oppTac;
      addLog(NARRATION.oppTactic(oppTeam.shortName, oppTac));
    }

    // Posse e pressão
    const possTarget = 50 + tac.possession - TACTICS[sim.oppTactic].possession + clamp(edge, -20, 20) * 0.8;
    sim.possSum += clamp(possTarget + (Math.random() * 12 - 6), 25, 75);
    sim.possN++;
    sim.pressure = clamp(sim.pressure * 0.5 + (possTarget - 50) * 1.2 + (Math.random() * 70 - 35), -80, 80);
    moveBall(sim.pressure);

    const rates = chanceRates({ edge, tactic: sim.tactic, oppTactic: sim.oppTactic, stamina: sim.stamina, torcida });
    const r = Math.random();
    if (r < rates.user) userChance();
    else if (r < rates.user + rates.rival) rivalChance();
    else if (sim.minute % 4 === 0) {
      const t = sim.pressure >= 0 ? userTeam.shortName : oppTeam.shortName;
      addLog(Math.random() < 0.12 ? `🟨 ${NARRATION.card(Math.random() < 0.5 ? userTeam.shortName : oppTeam.shortName)}` : NARRATION.pressure(t));
    }

    if (sim.minute === 45) {
      SoundManager.playWhistle();
      addLog(`⏸️ Fim do primeiro tempo: ${sim.userGoals} x ${sim.oppGoals}.`);
      sim.stamina = clamp(sim.stamina + 15, 0, 100);
      setPhase('halftime');
    }
    if (sim.minute === 90 && sim.stoppage === 0) {
      sim.stoppage = 2 + Math.floor(Math.random() * 3);
      addLog(`⏱️ O quarto árbitro indica +${sim.stoppage} minutos de acréscimo.`);
    }
    if (sim.minute >= 90 + sim.stoppage && sim.stoppage > 0 && !momentRef.current) {
      endRegulation();
    }
    setTick(t => t + 1);
  };

  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    if (phase !== 'live') return;
    const id = setInterval(() => stepRef.current(), speed === 1 ? 620 : 310);
    return () => clearInterval(id);
  }, [phase, speed]);

  const kickoff = () => {
    SoundManager.playWhistle();
    SoundManager.startCrowd();
    Vibration.vibrate(250);
    addLog(NARRATION.kickoff(team1.shortName));
    moveBall(0);
    setPhase('live');
  };

  const onMomentDone = (r: MomentResult) => {
    sim.momentsTotal++;
    if (r.userWon) sim.momentsWon++;
    sim.ratings.push(qualityToRating(r.quality));
    if (r.userCol !== undefined) sim.lastUserCol = r.userCol;
    if (r.penaltySave) sim.penaltySaves++;
    setMoment(null);
    if (r.goal) registerGoal(r.goal, r.text, false);
    else addLog(r.userWon ? `✅ ${r.text}` : r.text);
    // Fim do jogo pode ter chegado durante o lance
    if (sim.stoppage > 0 && sim.minute >= 90 + sim.stoppage && phaseRef.current === 'live') endRegulation();
  };

  const setTactic = (t: Tactic) => {
    if (sim.tactic === t) return;
    SoundManager.playClick();
    sim.tactic = t;
    addLog(`📋 ${userTeam.shortName} muda para ${TACTICS[t].label.toLowerCase()}.`);
  };

  const substitute = () => {
    if (sim.subsLeft <= 0) return;
    SoundManager.playWhistle();
    sim.subsLeft--;
    sim.stamina = clamp(sim.stamina + SUB_GAIN, 0, 100);
    sim.tiredWarned = sim.stamina < 35;
    addLog(`🔁 Substituição no ${userTeam.shortName}: entra sangue novo!`);
  };

  const playCard = () => {
    if (!card || cardUsed || phase !== 'live' || moment) return;
    setCardUsed(true);
    Vibration.vibrate([0, 50, 40, 50]);
    if (card === 'muralha') {
      sim.muralha = true;
      addLog('🧱 Carta Muralha: o próximo ataque do rival vai parar na defesa.');
    } else if (card === 'torcida') {
      sim.torcidaUntil = sim.minute + 10;
      addLog('📣 Carta Grito da torcida: 10 minutos de pressão total!');
    } else {
      sim.userShots++;
      addLog('🚀 Carta Chute de longe: o craque arma o chute!');
      openMoment('chute_longe');
    }
  };

  const possession = sim.possN ? Math.round(sim.possSum / sim.possN) : 50;
  const clock = sim.minute > 90 ? `90+${sim.minute - 90}` : `${sim.minute}`;
  const s1 = userSide === 1 ? sim.userGoals : sim.oppGoals;
  const s2 = userSide === 1 ? sim.oppGoals : sim.userGoals;
  const staminaColor = sim.stamina >= 60 ? '#3DDC6A' : sim.stamina >= 35 ? C.yellow : C.red;
  const cardDef = CARDS.find(c => c.id === card);

  // ===================== Pré-jogo =====================
  if (phase === 'pre') {
    return (
      <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
        <ScrollView contentContainerStyle={styles.preContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.kicker}>MODO CRAQUE</Text>
          <WhiteCard style={styles.preVs}>
            <View style={styles.preTeam}>
              <TeamShield team={team1} size="lg" />
              <Text style={styles.preTeamName} numberOfLines={1}>{team1.shortName}</Text>
              <Text style={styles.preOvr}>OVR {team1Ovr}</Text>
            </View>
            <Text style={styles.preX}>X</Text>
            <View style={styles.preTeam}>
              <TeamShield team={team2} size="lg" />
              <Text style={styles.preTeamName} numberOfLines={1}>{team2.shortName}</Text>
              <Text style={styles.preOvr}>OVR {team2Ovr}</Text>
            </View>
          </WhiteCard>
          <Text style={styles.preYou}>Você comanda o {userTeam.name}</Text>

          <Text style={styles.section}>SEU PALPITE <Text style={styles.sectionSub}>· acertou, ganha +{PREDICTION_BONUS} moedas</Text></Text>
          <View style={styles.row3}>
            {(['vitoria', 'empate', 'derrota'] as Guess[]).map(g => (
              <TouchableOpacity
                key={g}
                activeOpacity={0.85}
                style={[styles.chip, guess === g && styles.chipOn]}
                onPress={() => {
                  SoundManager.playClick();
                  setGuess(guess === g ? null : g);
                }}
              >
                <Text style={[styles.chipText, guess === g && { color: C.yellowText }]}>
                  {g === 'vitoria' ? 'VITÓRIA' : g === 'empate' ? 'EMPATE' : 'DERROTA'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.section}>CARTA DA PARTIDA <Text style={styles.sectionSub}>· use uma vez no jogo</Text></Text>
          <View style={{ gap: 8 }}>
            {CARDS.map(c => (
              <TouchableOpacity
                key={c.id}
                activeOpacity={0.85}
                onPress={() => {
                  SoundManager.playClick();
                  setCard(c.id);
                }}
                style={[styles.cardOpt, card === c.id && styles.cardOptOn]}
              >
                <Text style={styles.cardIcon}>{c.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, card === c.id && { color: C.yellowText }]}>{c.title.toUpperCase()}</Text>
                  <Text style={[styles.cardDesc, card === c.id && { color: C.yellowText }]}>{c.description}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.tipBox}>
            <Text style={styles.tipText}>
              O jogo para nos lances decisivos: acerte o tempo na barra, escolha o canto e pule para defender. Troque a tática e faça substituições quando o fôlego cair.
            </Text>
          </View>

          <GameButton label="Entrar em campo" tone="team" size="lg" disabled={!card} onPress={kickoff} />
          {!card && <Text style={styles.needCard}>Escolha uma carta para começar.</Text>}
          <GameButton label="Voltar" tone="white" size="sm" onPress={onCancel} />
        </ScrollView>
      </LinearGradient>
    );
  }

  // ===================== Partida =====================
  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      {/* Placar de TV */}
      <View style={styles.board}>
        <LinearGradient colors={board.left} style={styles.boardSide}>
          <TeamShield team={team1} size="sm" />
          <Text style={styles.boardTeam} numberOfLines={1}>{team1.shortName}</Text>
        </LinearGradient>
        <View style={[styles.boardCenter, { backgroundColor: board.center }]}>
          <Text style={styles.boardScore}>{s1}</Text>
          <View style={styles.clock}>
            <Text style={styles.clockText}>{clock}'</Text>
          </View>
          <Text style={styles.boardScore}>{s2}</Text>
        </View>
        <LinearGradient colors={board.right} style={[styles.boardSide, { flexDirection: 'row-reverse' }]}>
          <TeamShield team={team2} size="sm" />
          <Text style={styles.boardTeam} numberOfLines={1}>{team2.shortName}</Text>
        </LinearGradient>
      </View>

      {/* Campo visto de cima: o time do jogador ataca para a direita */}
      <View style={styles.pitch}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <View key={i} style={[styles.pitchStripe, { left: (PITCH_W / 6) * i, opacity: i % 2 ? 0 : 1 }]} />
        ))}
        <View style={styles.pitchHalf} />
        <View style={styles.pitchCircle} />
        <View style={[styles.pitchBox, { left: -2 }]} />
        <View style={[styles.pitchBox, { right: -2 }]} />
        <View style={[styles.pitchTag, { left: 6 }]}>
          <Text style={styles.pitchTagText}>{userTeam.shortName}</Text>
        </View>
        <View style={[styles.pitchTag, { right: 6 }]}>
          <Text style={styles.pitchTagText}>{oppTeam.shortName}</Text>
        </View>
        <Animated.Text
          style={[styles.ball, { transform: [{ translateX: Animated.add(ballX, -9) }, { translateY: Animated.add(ballY, -10) }] }]}
        >
          ⚽
        </Animated.Text>
      </View>

      {/* Estatísticas ao vivo */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statVal}>{possession}%</Text>
          <Text style={styles.statLabel}>POSSE</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statVal}>{sim.userShots} - {sim.oppShots}</Text>
          <Text style={styles.statLabel}>FINALIZAÇÕES</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statVal}>{sim.momentsWon}/{sim.momentsTotal}</Text>
          <Text style={styles.statLabel}>LANCES</Text>
        </View>
      </View>

      {/* Fôlego e substituições */}
      <View style={styles.staminaRow}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.staminaLabel}>
            FÔLEGO {Math.round(sim.stamina)}%{sim.minute <= sim.torcidaUntil ? ' · 📣 TORCIDA EMPURRANDO' : ''}
          </Text>
          <View style={styles.staminaTrack}>
            <View style={[styles.staminaFill, { width: `${sim.stamina}%`, backgroundColor: staminaColor }]} />
          </View>
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={sim.subsLeft <= 0}
          onPress={substitute}
          style={[styles.subBtn, sim.subsLeft <= 0 && { opacity: 0.45 }]}
        >
          <Text style={styles.subText}>🔁 TROCAR ({sim.subsLeft})</Text>
        </TouchableOpacity>
      </View>

      {/* Tática ao vivo */}
      <View style={styles.tactics}>
        {(Object.keys(TACTICS) as Tactic[]).map(t => {
          const on = sim.tactic === t;
          return (
            <TouchableOpacity
              key={t}
              activeOpacity={0.85}
              onPress={() => {
                setTactic(t);
                setTick(x => x + 1);
              }}
              style={[styles.tacBtn, on && styles.tacOn]}
            >
              <Text style={[styles.tacText, on && { color: C.yellowText }]}>{TACTICS[t].label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.tacHint}>{TACTICS[sim.tactic].hint}</Text>

      {/* Carta e velocidade */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={playCard}
          disabled={cardUsed}
          style={[styles.cardBtn, cardUsed && { opacity: 0.45 }]}
        >
          <Text style={styles.cardBtnText} numberOfLines={1}>
            {cardUsed ? 'CARTA USADA' : `${cardDef?.icon} USAR ${cardDef?.title.toUpperCase()}`}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            SoundManager.playClick();
            setSpeed(speed === 1 ? 2 : 1);
          }}
          style={styles.speedBtn}
        >
          <Text style={styles.speedText}>{speed}x</Text>
        </TouchableOpacity>
      </View>

      {/* Narração */}
      <View style={styles.feed}>
        <View style={styles.feedHead}>
          <Text style={styles.feedTitle}>NARRAÇÃO</Text>
          <View style={styles.live}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>AO VIVO</Text>
          </View>
        </View>
        {/* Lance mais recente no topo: sem rolagem automática roubando o toque */}
        <ScrollView showsVerticalScrollIndicator={false}>
          {logs
            .slice()
            .reverse()
            .map((l, i) => (
              <Text key={logs.length - i} style={[styles.logLine, l.includes('⚽') && styles.logGoal, i === 0 && styles.logLatest]}>
                {l}
              </Text>
            ))}
        </ScrollView>
      </View>

      <TouchableOpacity onPress={onCancel} style={styles.quit} activeOpacity={0.8}>
        <Text style={styles.quitText}>Abandonar partida</Text>
      </TouchableOpacity>

      {/* Intervalo */}
      {phase === 'halftime' && (
        <View style={styles.overlay}>
          <WhiteCard style={styles.halfCard}>
            <Text style={styles.halfTitle}>INTERVALO</Text>
            <Text style={styles.halfScore}>
              {userTeam.shortName} {sim.userGoals} x {sim.oppGoals} {oppTeam.shortName}
            </Text>
            <Text style={styles.halfInfo}>
              Posse {possession}% · Finalizações {sim.userShots} a {sim.oppShots} · Fôlego {Math.round(sim.stamina)}%
            </Text>
            <Text style={styles.halfSection}>TÁTICA PARA O 2º TEMPO</Text>
            <View style={styles.tactics}>
              {(Object.keys(TACTICS) as Tactic[]).map(t => (
                <TouchableOpacity
                  key={t}
                  activeOpacity={0.85}
                  onPress={() => {
                    setTactic(t);
                    setTick(x => x + 1);
                  }}
                  style={[styles.tacBtn, styles.tacBtnLight, sim.tactic === t && styles.tacOn]}
                >
                  <Text style={[styles.tacText, { color: C.ink }, sim.tactic === t && { color: C.yellowText }]}>{TACTICS[t].label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <GameButton
              label={`Substituir (${sim.subsLeft})`}
              sublabel={`+${SUB_GAIN}% de fôlego`}
              tone="navy"
              size="sm"
              disabled={sim.subsLeft <= 0}
              onPress={() => {
                substitute();
                setTick(x => x + 1);
              }}
            />
            <GameButton
              label="Voltar para o 2º tempo"
              tone="yellow"
              onPress={() => {
                SoundManager.playWhistle();
                addLog('▶️ Começa o segundo tempo!');
                setPhase('live');
              }}
            />
          </WhiteCard>
        </View>
      )}

      {/* Lance decisivo */}
      {moment && (
        <MomentOverlay
          key={`${moment.minute}-${moment.kind}`}
          kind={moment.kind}
          minute={moment.minute}
          userTeam={userTeam}
          oppTeam={oppTeam}
          edge={edge}
          stamina={sim.stamina}
          keeperMania={keeperMania}
          kickerMania={kickerMania}
          lastUserCol={sim.lastUserCol}
          showKickerHint={false}
          onDone={onMomentDone}
        />
      )}

      {/* Pênaltis */}
      {phase === 'shootout' && !penalties && (
        <ShootoutOverlay
          userTeam={userTeam}
          oppTeam={oppTeam}
          edge={edge}
          keeperMania={keeperMania}
          kickerMania={kickerMania}
          onDone={r => {
            setPenalties(r);
            addLog(`🥅 Pênaltis: ${userTeam.shortName} ${r.user} x ${r.rival} ${oppTeam.shortName}.`);
            finishMatch(r);
          }}
        />
      )}

      {/* Gol (lances automáticos) */}
      {goalFlash && (
        <View style={[styles.overlay, { backgroundColor: celebration.background }]}>
          <Text style={styles.flashTitle}>{celebration.title}</Text>
          <TeamShield team={goalFlash.team} size="xl" />
          <Text style={styles.flashTeam}>{goalFlash.team.name.toUpperCase()}</Text>
          <Text style={styles.flashText}>{goalFlash.text}</Text>
        </View>
      )}

      {phase === 'end' && (
        <View style={styles.overlay}>
          <Text style={styles.flashTitle}>FIM DE JOGO</Text>
          <Text style={styles.flashTeam}>
            {userTeam.shortName} {sim.userGoals} x {sim.oppGoals} {oppTeam.shortName}
          </Text>
          {penalties && (
            <Text style={styles.flashText}>
              Pênaltis: {penalties.user} x {penalties.rival}
            </Text>
          )}
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 44, paddingHorizontal: 16 },

  // Pré-jogo
  preContent: { paddingTop: 10, paddingBottom: 40, gap: 12 },
  kicker: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 30, textAlign: 'center', letterSpacing: 2 },
  preVs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16 },
  preTeam: { alignItems: 'center', width: 100, gap: 4 },
  preTeamName: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 18 },
  preOvr: { color: C.inkSoft, fontFamily: LABEL_FONT, fontSize: 12 },
  preX: { color: C.inkSoft, fontFamily: TITLE_FONT, fontSize: 30 },
  preYou: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 14, textAlign: 'center' },
  section: { color: C.white, fontFamily: TITLE_FONT, fontSize: 19, marginTop: 6 },
  sectionSub: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 13 },
  row3: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, backgroundColor: C.cardStrong, borderRadius: 4, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: C.cardLine },
  chipOn: { backgroundColor: C.yellow, borderColor: C.yellow },
  chipText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 17 },
  cardOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.cardStrong,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: C.cardLine,
  },
  cardOptOn: { backgroundColor: C.yellow, borderColor: C.yellow },
  cardIcon: { fontSize: 28 },
  cardTitle: { color: C.white, fontFamily: TITLE_FONT, fontSize: 19 },
  cardDesc: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 13 },
  tipBox: { backgroundColor: C.card, borderRadius: 4, padding: 12, borderLeftWidth: 4, borderLeftColor: C.yellow },
  tipText: { color: C.white, fontFamily: LABEL_FONT, fontSize: 13.5, lineHeight: 19 },
  needCard: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 12.5, textAlign: 'center', marginTop: -4 },

  // Placar
  board: { flexDirection: 'row', alignItems: 'stretch', height: 50, borderRadius: 4, overflow: 'hidden' },
  boardSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  boardTeam: { color: C.white, fontFamily: TITLE_FONT, fontSize: 17, flexShrink: 1 },
  boardCenter: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  boardScore: { color: C.white, fontFamily: TITLE_FONT, fontSize: 30 },
  clock: { backgroundColor: C.yellow, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 3 },
  clockText: { color: C.yellowText, fontFamily: TITLE_FONT, fontSize: 15 },

  // Campo
  pitch: {
    width: PITCH_W,
    height: PITCH_H,
    alignSelf: 'center',
    marginTop: 10,
    backgroundColor: C.grass,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  pitchStripe: { position: 'absolute', top: 0, bottom: 0, width: PITCH_W / 6, backgroundColor: 'rgba(255,255,255,0.06)' },
  pitchHalf: { position: 'absolute', left: PITCH_W / 2 - 1, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.7)' },
  pitchCircle: {
    position: 'absolute',
    left: PITCH_W / 2 - 24,
    top: PITCH_H / 2 - 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  pitchBox: { position: 'absolute', top: PITCH_H / 2 - 30, width: 34, height: 60, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  pitchTag: { position: 'absolute', top: 4, backgroundColor: 'rgba(11,31,58,0.75)', paddingHorizontal: 5, borderRadius: 2 },
  pitchTagText: { color: C.white, fontFamily: LABEL_FONT, fontSize: 10.5 },
  ball: { position: 'absolute', left: 0, top: 0, fontSize: 17 },

  // Estatísticas
  statsRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
  stat: { flex: 1, backgroundColor: C.cardStrong, borderRadius: 4, paddingVertical: 6, alignItems: 'center' },
  statVal: { color: C.white, fontFamily: TITLE_FONT, fontSize: 20 },
  statLabel: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 10.5, letterSpacing: 0.5 },

  // Fôlego
  staminaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  staminaLabel: { color: C.white, fontFamily: LABEL_FONT, fontSize: 12 },
  staminaTrack: { height: 10, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 5, overflow: 'hidden' },
  staminaFill: { height: '100%', borderRadius: 5 },
  subBtn: { backgroundColor: C.navy, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: C.navySoft },
  subText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 14 },

  // Tática
  tactics: { flexDirection: 'row', gap: 6, marginTop: 10 },
  tacBtn: { flex: 1, backgroundColor: C.cardStrong, borderRadius: 4, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: C.cardLine },
  tacBtnLight: { backgroundColor: '#EEF2F6', borderColor: '#D5DCE4' },
  tacOn: { backgroundColor: C.yellow, borderColor: C.yellowDark },
  tacText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 14.5 },
  tacHint: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 11.5, textAlign: 'center', marginTop: 4 },

  // Carta e velocidade
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  cardBtn: { flex: 1, backgroundColor: C.red, borderRadius: 4, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: C.redDark },
  cardBtnText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 16 },
  speedBtn: { backgroundColor: C.navy, borderRadius: 4, paddingHorizontal: 16, justifyContent: 'center' },
  speedText: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 18 },

  // Narração
  feed: { flex: 1, marginTop: 10, backgroundColor: C.card, borderRadius: 4, padding: 10, borderWidth: 1, borderColor: C.cardLine },
  feedHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  feedTitle: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 15, letterSpacing: 1 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.red, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.white },
  liveText: { color: C.white, fontFamily: LABEL_FONT, fontSize: 10.5 },
  logLine: { color: C.white, fontSize: 12.5, lineHeight: 18, fontWeight: '600', marginBottom: 3 },
  logGoal: { color: C.yellow, fontWeight: '900' },
  logLatest: { fontSize: 14, fontWeight: '800' },
  quit: { alignSelf: 'center', paddingVertical: 10 },
  quitText: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 13 },

  // Sobreposições
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(4, 22, 10, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    zIndex: 40,
  },
  halfCard: { alignSelf: 'stretch', gap: 10 },
  halfTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 34, textAlign: 'center' },
  halfScore: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 24, textAlign: 'center' },
  halfInfo: { color: C.inkSoft, fontFamily: LABEL_FONT, fontSize: 13, textAlign: 'center' },
  halfSection: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 17, marginTop: 4 },
  flashTitle: { color: C.white, fontFamily: TITLE_FONT, fontSize: 56, textAlign: 'center' },
  flashTeam: { color: C.white, fontFamily: TITLE_FONT, fontSize: 26, textAlign: 'center' },
  flashText: { color: C.white, fontFamily: LABEL_FONT, fontSize: 16, textAlign: 'center' },
});
