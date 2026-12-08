import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, Animated, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Team } from '../types';
import { TeamShield } from './SelectionScreen';
import { AICommentator } from '../commentary';
import { RewardSummary } from '../progress';
import type { CraqueExtra } from './CraqueMatchScreen';
import { C, SKY_GRADIENT, TITLE_FONT, LABEL_FONT } from '../theme';
import { GameButton, TitleText, WhiteCard } from '../components/ui';

interface ResultScreenProps {
  mode: 'quick' | 'arcade';
  team1: Team;
  team2: Team;
  score1: number;
  score2: number;
  wasTurnaround: boolean;
  hadLateGoal: boolean;
  standings?: any;
  userTeamId?: string;
  rewards?: RewardSummary | null;
  craque?: CraqueExtra;
  onNextAction: () => void; // Revanche ou Voltar ao Campeonato
  onBackMenu: () => void;
}

export default function ResultScreen({
  mode,
  team1,
  team2,
  score1,
  score2,
  wasTurnaround,
  hadLateGoal,
  standings,
  userTeamId,
  rewards,
  craque,
  onNextAction,
  onBackMenu,
}: ResultScreenProps) {
  const pens = craque?.penalties;
  const isDraw = score1 === score2 && !pens;
  const winner = pens ? (pens[0] > pens[1] ? team1 : team2) : score1 > score2 ? team1 : team2;

  // No modo rápido o time do jogador é o primeiro escolhido
  const userId = userTeamId || team1.id;
  const userIsHome = team1.id === userId;
  const userScore = userIsHome ? score1 : score2;
  const oppScore = userIsHome ? score2 : score1;
  const userPens = pens ? (userIsHome ? pens[0] : pens[1]) : 0;
  const oppPens = pens ? (userIsHome ? pens[1] : pens[0]) : 0;
  const outcome =
    userScore > oppScore || (pens && userPens > oppPens)
      ? 'win'
      : userScore < oppScore || (pens && userPens < oppPens)
        ? 'loss'
        : 'draw';

  const pop = useRef(new Animated.Value(0.4)).current;
  const rewardIn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    Animated.timing(rewardIn, { toValue: 1, duration: 500, delay: 350, useNativeDriver: true }).start();
  }, []);

  const matchComment = AICommentator.generateMatchComment(team1, team2, score1, score2, {
    standings,
    userTeamId,
    wasTurnaround,
    hadLateGoal,
  });

  const headline = outcome === 'win' ? 'VITÓRIA!' : outcome === 'loss' ? 'DERROTA' : 'EMPATE';
  const headColor = outcome === 'win' ? C.yellow : outcome === 'loss' ? C.coral : C.white;

  const handleShare = () => {
    Share.share({
      message: `⚽ ${team1.name} ${score1} x ${score2} ${team2.name}${pens ? ` (pênaltis ${pens[0]} x ${pens[1]})` : ''} no FutArena 2027! ${
        outcome === 'win' ? 'Ganhei! 🏆' : outcome === 'draw' ? 'Ficou no empate.' : 'Revanche já!'
      }`,
    }).catch(() => {});
  };

  const totalCoins = rewards ? rewards.coins + rewards.levelUpCoins + rewards.achievementCoins : 0;

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.overTitle}>FIM DE JOGO</Text>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <TitleText style={[styles.title, { color: headColor }]}>{headline}</TitleText>
        </Animated.View>

        {/* Placar */}
        <WhiteCard style={styles.scoreCard}>
          <View style={styles.scoreRow}>
            <View style={styles.teamCol}>
              <TeamShield team={team1} size="lg" />
              <Text style={styles.teamName} numberOfLines={1}>{team1.shortName}</Text>
            </View>
            <Text style={styles.scoreText}>
              {score1}
              <Text style={styles.scoreX}> x </Text>
              {score2}
            </Text>
            <View style={styles.teamCol}>
              <TeamShield team={team2} size="lg" />
              <Text style={styles.teamName} numberOfLines={1}>{team2.shortName}</Text>
            </View>
          </View>
          {pens && (
            <Text style={styles.pensText}>
              Pênaltis: {pens[0]} x {pens[1]}
            </Text>
          )}
          {!isDraw && <Text style={styles.winnerText}>{winner.name} venceu{pens ? ' nos pênaltis' : ''}</Text>}
        </WhiteCard>

        {/* Desempenho no Modo Craque */}
        {craque && (
          <WhiteCard style={styles.craqueCard}>
            <Text style={styles.rewardTitle}>SEU DESEMPENHO</Text>
            <View style={styles.craqueRow}>
              <View style={styles.craqueStat}>
                <Text style={[styles.craqueVal, { color: craque.rating >= 7 ? C.grassDark : craque.rating >= 5.5 ? C.ink : C.red }]}>
                  {craque.rating.toFixed(1).replace('.', ',')}
                </Text>
                <Text style={styles.craqueLabel}>NOTA</Text>
              </View>
              <View style={styles.craqueStat}>
                <Text style={styles.craqueVal}>
                  {craque.stats.momentsWon}/{craque.stats.momentsTotal}
                </Text>
                <Text style={styles.craqueLabel}>LANCES VENCIDOS</Text>
              </View>
              <View style={styles.craqueStat}>
                <Text style={styles.craqueVal}>{craque.stats.penaltySaves}</Text>
                <Text style={styles.craqueLabel}>DEFESAS DE PÊNALTI</Text>
              </View>
            </View>
            {craque.prediction && (
              <Text style={styles.rewardLine}>
                {craque.prediction === 'acertou'
                  ? `Palpite certo! +${craque.stats.predictionBonus} moedas`
                  : 'Palpite errado desta vez.'}
              </Text>
            )}
          </WhiteCard>
        )}

        {/* Recompensas */}
        {rewards && (
          <Animated.View style={{ opacity: rewardIn, transform: [{ translateY: rewardIn.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>
            <WhiteCard style={styles.rewardCard}>
              <Text style={styles.rewardTitle}>RECOMPENSAS</Text>
              <View style={styles.rewardRow}>
                <View style={[styles.rewardChip, { backgroundColor: C.yellow }]}>
                  <Text style={[styles.rewardChipText, { color: C.yellowText }]}>🪙 +{totalCoins}</Text>
                </View>
                {rewards.xp > 0 && (
                  <View style={[styles.rewardChip, { backgroundColor: C.navy }]}>
                    <Text style={styles.rewardChipText}>⭐ +{rewards.xp} XP</Text>
                  </View>
                )}
              </View>
              {rewards.levelUp && (
                <Text style={styles.rewardLine}>Subiu para o nível {rewards.levelUp}! (+{rewards.levelUpCoins} moedas)</Text>
              )}
              {rewards.missionsCompleted.map(m => (
                <Text key={m} style={styles.rewardLine}>Missão pronta: {m} (pegue em Desafios)</Text>
              ))}
              {rewards.achievements.map(a => (
                <Text key={a.id} style={styles.rewardLine}>{a.icon} Conquista: {a.title} (+{a.reward})</Text>
              ))}
              {mode === 'arcade' && (
                <Text style={styles.rewardHint}>Use as moedas no CT do campeonato ou na loja.</Text>
              )}
            </WhiteCard>
          </Animated.View>
        )}

        {/* Comentário */}
        <View style={styles.commentaryCard}>
          <Text style={styles.commentaryIcon}>NARRAÇÃO</Text>
          <Text style={styles.commentaryText}>"{matchComment}"</Text>
        </View>

        <View style={styles.actions}>
          <GameButton
            label={mode === 'quick' ? 'Revanche' : 'Voltar ao campeonato'}
                        tone="yellow"
            size="lg"
            onPress={onNextAction}
          />
          <View style={styles.row2}>
            <GameButton label="Compartilhar" tone="navy" style={{ flex: 1 }} onPress={handleShare} />
            <GameButton label="Menu" tone="white" style={{ flex: 1 }} onPress={onBackMenu} />
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 14 },
  overTitle: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 15, textAlign: 'center', letterSpacing: 4 },
  title: { fontSize: 64, textAlign: 'center', letterSpacing: 2 },
  scoreCard: { paddingVertical: 18 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teamCol: { alignItems: 'center', width: 90, gap: 6 },
  teamName: { color: C.ink, fontWeight: '900', fontSize: 13 },
  scoreText: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 46 },
  scoreX: { color: C.inkSoft, fontSize: 24 },
  pensText: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 20, textAlign: 'center', marginTop: 8 },
  craqueCard: { gap: 10 },
  craqueRow: { flexDirection: 'row', gap: 8 },
  craqueStat: { flex: 1, alignItems: 'center', backgroundColor: '#EEF2F6', borderRadius: 4, paddingVertical: 8 },
  craqueVal: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 28 },
  craqueLabel: { color: C.inkSoft, fontFamily: LABEL_FONT, fontSize: 10.5, textAlign: 'center' },
  winnerText: { color: C.inkSoft, fontWeight: '800', textAlign: 'center', marginTop: 10, fontSize: 13 },
  rewardCard: { gap: 8 },
  rewardTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 22 },
  rewardRow: { flexDirection: 'row', gap: 8 },
  rewardChip: { borderRadius: 4, paddingHorizontal: 14, paddingVertical: 8 },
  rewardChipText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 20 },
  rewardLine: { color: C.ink, fontWeight: '700', fontSize: 13 },
  rewardHint: { color: C.inkSoft, fontSize: 11.5 },
  commentaryCard: { backgroundColor: C.card, borderRadius: 4, padding: 14, borderWidth: 1, borderColor: C.cardLine },
  commentaryIcon: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 15, letterSpacing: 1, marginBottom: 6 },
  commentaryText: { color: C.white, fontSize: 13.5, lineHeight: 20, fontStyle: 'italic', fontWeight: '600' },
  actions: { gap: 10, marginTop: 4 },
  row2: { flexDirection: 'row', gap: 10 },
});
