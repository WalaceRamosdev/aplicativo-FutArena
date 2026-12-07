import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, SKY_GRADIENT, TITLE_FONT } from '../theme';
import { TopBar, GameButton, WhiteCard, ProgressBar, TitleText } from '../components/ui';
import { ProgressManager, useProfile, getMissionDef, ACHIEVEMENTS, DAILY_REWARDS } from '../progress';
import { getCosmetic } from '../cosmetics';
import { SoundManager } from '../sound';

export default function ChallengesScreen({ onBack }: { onBack: () => void }) {
  const profile = useProfile();
  const [toast, setToast] = useState('');

  useEffect(() => {
    ProgressManager.refreshDay();
  }, []);

  if (!profile) return <LinearGradient colors={SKY_GRADIENT} style={{ flex: 1 }} />;

  const canClaim = ProgressManager.canClaimDaily(profile);
  const nextDay = ProgressManager.nextDailyDay(profile);

  const celebrate = (text: string) => {
    SoundManager.playGoal();
    Vibration.vibrate([0, 40, 60, 40]);
    setToast(text);
  };

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <TopBar profile={profile} onBack={onBack} title="Desafios" />

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Prêmio diário */}
        <TitleText style={styles.section}>🎁 Prêmio diário</TitleText>
        <WhiteCard>
          <View style={styles.daysRow}>
            {DAILY_REWARDS.map((r, i) => {
              const day = i + 1;
              const done = canClaim ? day < nextDay : day <= nextDay;
              const today = canClaim && day === nextDay;
              return (
                <View key={day} style={[styles.day, done && styles.dayDone, today && styles.dayToday]}>
                  <Text style={[styles.dayLabel, (done || today) && { color: today ? C.yellowText : C.white }]}>Dia {day}</Text>
                  <Text style={styles.dayIcon}>{done ? '✓' : day === 7 ? '💰' : '🪙'}</Text>
                  <Text style={[styles.dayValue, (done || today) && { color: today ? C.yellowText : C.white }]}>{r}</Text>
                </View>
              );
            })}
          </View>
          {canClaim ? (
            <GameButton
              label={`Resgatar ${DAILY_REWARDS[nextDay - 1]} moedas`}
              tone="yellow"
              onPress={async () => {
                const got = await ProgressManager.claimDaily();
                if (got) celebrate(`+${got} moedas! Volte amanhã para o dia ${(nextDay % 7) + 1}.`);
              }}
            />
          ) : (
            <Text style={styles.claimedText}>Resgatado hoje. Volte amanhã para manter a sequência!</Text>
          )}
        </WhiteCard>

        {/* Missões do dia */}
        <TitleText style={styles.section}>🎯 Missões de hoje</TitleText>
        {profile.missions.list.map(m => {
          const def = getMissionDef(m.id);
          if (!def) return null;
          const ready = !m.claimed && m.progress >= def.target;
          return (
            <WhiteCard key={m.id} style={styles.missionCard}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.missionTitle}>{def.title}</Text>
                <ProgressBar value={m.progress} max={def.target} />
                <Text style={styles.missionMeta}>
                  {m.progress}/{def.target} · 🪙 {def.reward} + 25 XP
                </Text>
              </View>
              {m.claimed ? (
                <View style={styles.doneTag}><Text style={styles.doneText}>✓</Text></View>
              ) : (
                <GameButton
                  label={ready ? 'Pegar' : 'Jogar'}
                  tone={ready ? 'yellow' : 'white'}
                  size="sm"
                  style={{ width: 86 }}
                  onPress={async () => {
                    if (!ready) {
                      onBack();
                      return;
                    }
                    const got = await ProgressManager.claimMission(m.id);
                    if (got) celebrate(`Missão completa! +${got} moedas`);
                  }}
                />
              )}
            </WhiteCard>
          );
        })}
        <Text style={styles.hint}>Novas missões todos os dias.</Text>

        {/* Conquistas */}
        <TitleText style={styles.section}>🏅 Conquistas</TitleText>
        <View style={styles.achGrid}>
          {ACHIEVEMENTS.map(a => {
            const unlocked = !!profile.achievements[a.id];
            const item = a.unlocks ? getCosmetic(a.unlocks) : null;
            return (
              <WhiteCard key={a.id} style={[styles.achCard, !unlocked && styles.achLocked]}>
                <Text style={[styles.achIcon, !unlocked && { opacity: 0.35 }]}>{a.icon}</Text>
                <Text style={styles.achTitle}>{a.title}</Text>
                <Text style={styles.achDesc}>{a.description}</Text>
                <Text style={[styles.achReward, unlocked && { color: C.grassDark }]}>
                  {unlocked ? '✓ Conquistada' : `🪙 ${a.reward}${item ? ` + ${item.name}` : ''}`}
                </Text>
              </WhiteCard>
            );
          })}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 18, paddingBottom: 40, gap: 10 },
  section: { fontSize: 20, marginTop: 10 },
  toast: { marginHorizontal: 18, backgroundColor: C.ink, borderRadius: 12, padding: 10 },
  toastText: { color: C.white, fontWeight: '700', fontSize: 12.5, textAlign: 'center' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, gap: 4 },
  day: { flex: 1, alignItems: 'center', backgroundColor: '#EEF2F8', borderRadius: 10, paddingVertical: 6 },
  dayDone: { backgroundColor: C.grass },
  dayToday: { backgroundColor: C.yellow, transform: [{ scale: 1.08 }] },
  dayLabel: { fontSize: 9, fontWeight: '800', color: C.inkSoft },
  dayIcon: { fontSize: 16, marginVertical: 2, color: C.white, fontWeight: '900' },
  dayValue: { fontSize: 11, fontWeight: '900', color: C.ink },
  claimedText: { color: C.grassDark, fontWeight: '800', textAlign: 'center', fontSize: 13, paddingVertical: 6 },
  missionCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  missionTitle: { color: C.ink, fontWeight: '900', fontSize: 14 },
  missionMeta: { color: C.inkSoft, fontSize: 11, fontWeight: '700' },
  doneTag: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.grass, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: C.white, fontSize: 20, fontWeight: '900' },
  hint: { color: C.textSoft, fontSize: 11, textAlign: 'center' },
  achGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  achCard: { width: '48%', alignItems: 'center', gap: 3 },
  achLocked: { backgroundColor: '#F3F6FB' },
  achIcon: { fontSize: 30 },
  achTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 14, textAlign: 'center' },
  achDesc: { color: C.inkSoft, fontSize: 10.5, textAlign: 'center', minHeight: 28 },
  achReward: { color: C.yellowText, fontSize: 10.5, fontWeight: '900', textAlign: 'center' },
});
