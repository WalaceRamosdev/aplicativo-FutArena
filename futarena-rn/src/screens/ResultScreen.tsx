import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, Animated, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Team } from '../types';
import { TeamShield } from './SelectionScreen';
import { AICommentator } from '../commentary';
import { RewardSummary } from '../progress';
import { C, SKY_GRADIENT, TITLE_FONT } from '../theme';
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
  onNextAction,
  onBackMenu,
}: ResultScreenProps) {
  const isDraw = score1 === score2;
  const winner = score1 > score2 ? team1 : team2;

  // No modo rápido o time do jogador é o primeiro escolhido
  const userId = userTeamId || team1.id;
  const userIsHome = team1.id === userId;
  const userScore = userIsHome ? score1 : score2;
  const oppScore = userIsHome ? score2 : score1;
  const outcome = userScore > oppScore ? 'win' : userScore < oppScore ? 'loss' : 'draw';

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
      message: `⚽ ${team1.name} ${score1} x ${score2} ${team2.name} no FutArena 2027! ${
        outcome === 'win' ? 'Ganhei! 🏆' : outcome === 'draw' ? 'Ficou no empate.' : 'Revanche já!'
      }`,
    }).catch(() => {});
  };

  const totalCoins = rewards ? rewards.coins + rewards.levelUpCoins + rewards.achievementCoins : 0;

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.overTitle}>Apito final</Text>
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
          {!isDraw && <Text style={styles.winnerText}>🏅 {winner.name} venceu</Text>}
        </WhiteCard>

        {/* Recompensas */}
        {rewards && (
          <Animated.View style={{ opacity: rewardIn, transform: [{ translateY: rewardIn.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>
            <WhiteCard style={styles.rewardCard}>
              <Text style={styles.rewardTitle}>Recompensas</Text>
              <View style={styles.rewardRow}>
                <View style={[styles.rewardChip, { backgroundColor: C.yellow }]}>
                  <Text style={[styles.rewardChipText, { color: C.yellowText }]}>🪙 +{totalCoins}</Text>
                </View>
                {rewards.xp > 0 && (
                  <View style={[styles.rewardChip, { backgroundColor: C.purple }]}>
                    <Text style={styles.rewardChipText}>⭐ +{rewards.xp} XP</Text>
                  </View>
                )}
              </View>
              {rewards.levelUp && (
                <Text style={styles.rewardLine}>🎉 Subiu para o nível {rewards.levelUp}! (+{rewards.levelUpCoins} moedas)</Text>
              )}
              {rewards.missionsCompleted.map(m => (
                <Text key={m} style={styles.rewardLine}>🎯 Missão pronta: {m} (pegue em Desafios)</Text>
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
          <Text style={styles.commentaryIcon}>🎙️ O narrador diz</Text>
          <Text style={styles.commentaryText}>"{matchComment}"</Text>
        </View>

        <View style={styles.actions}>
          <GameButton
            label={mode === 'quick' ? 'Revanche' : 'Voltar ao campeonato'}
            icon={mode === 'quick' ? '⚽' : '🏆'}
            tone="yellow"
            size="lg"
            onPress={onNextAction}
          />
          <View style={styles.row2}>
            <GameButton label="Compartilhar" icon="📤" tone="mint" style={{ flex: 1 }} onPress={handleShare} />
            <GameButton label="Menu" icon="🏠" tone="white" style={{ flex: 1 }} onPress={onBackMenu} />
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 14 },
  overTitle: { color: C.textSoft, fontSize: 13, fontWeight: '800', textAlign: 'center', letterSpacing: 1 },
  title: { fontSize: 48, textAlign: 'center' },
  scoreCard: { paddingVertical: 18 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teamCol: { alignItems: 'center', width: 90, gap: 6 },
  teamName: { color: C.ink, fontWeight: '900', fontSize: 13 },
  scoreText: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 46 },
  scoreX: { color: C.inkSoft, fontSize: 24 },
  winnerText: { color: C.inkSoft, fontWeight: '800', textAlign: 'center', marginTop: 10, fontSize: 13 },
  rewardCard: { gap: 8 },
  rewardTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 18 },
  rewardRow: { flexDirection: 'row', gap: 8 },
  rewardChip: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  rewardChipText: { color: C.white, fontWeight: '900', fontSize: 16 },
  rewardLine: { color: C.ink, fontWeight: '700', fontSize: 13 },
  rewardHint: { color: C.inkSoft, fontSize: 11.5 },
  commentaryCard: { backgroundColor: C.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.cardLine },
  commentaryIcon: { color: C.yellow, fontSize: 12, fontWeight: '900', marginBottom: 6 },
  commentaryText: { color: C.white, fontSize: 13.5, lineHeight: 20, fontStyle: 'italic', fontWeight: '600' },
  actions: { gap: 10, marginTop: 4 },
  row2: { flexDirection: 'row', gap: 10 },
});
