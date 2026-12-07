import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Modal, StatusBar, Animated, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SoundManager } from '../sound';
import { C, SKY_GRADIENT, TITLE_FONT } from '../theme';
import { GameButton, TopBar, TitleText, WhiteCard, ProgressBar } from '../components/ui';
import { ProgressManager, useProfile, getMissionDef, DAILY_REWARDS } from '../progress';

interface MenuScreenProps {
  onStartGameMode: (mode: 'quick' | 'arcade') => void;
  onContinueArcade: () => void;
  onViewStats: () => void;
  onViewHistory: () => void;
  onOpenShop: () => void;
  onOpenChallenges: () => void;
  hasSavedProgress: boolean;
  savedProgressInfo: string;
  onDeleteSavedProgress: () => Promise<void>;
}

// O pop-up do prêmio diário aparece uma vez por abertura do app
let dailyPopupShown = false;

export default function MenuScreen({
  onStartGameMode,
  onContinueArcade,
  onViewStats,
  onViewHistory,
  onOpenShop,
  onOpenChallenges,
  hasSavedProgress,
  savedProgressInfo,
  onDeleteSavedProgress,
}: MenuScreenProps) {
  const profile = useProfile();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [dailyClaimed, setDailyClaimed] = useState(0);

  // Logo flutuando e bola girando
  const float = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    SoundManager.init().then(() => setSoundEnabled(SoundManager.getSoundEnabled()));
    ProgressManager.refreshDay();
    Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    ).start();
    Animated.loop(Animated.timing(spin, { toValue: 1, duration: 6000, useNativeDriver: true })).start();
  }, []);

  useEffect(() => {
    if (profile && !dailyPopupShown && ProgressManager.canClaimDaily(profile)) {
      dailyPopupShown = true;
      setShowDailyModal(true);
    }
  }, [profile?.daily.lastClaim, !!profile]);

  const handleToggleSound = async () => {
    const enabled = await SoundManager.toggleSound();
    setSoundEnabled(enabled);
    SoundManager.playClick();
  };

  const handleConfirmReset = async () => {
    SoundManager.playWhistle();
    await onDeleteSavedProgress();
    setShowResetConfirmModal(false);
  };

  const handleClaimDaily = async () => {
    const got = await ProgressManager.claimDaily();
    if (got) {
      SoundManager.playGoal();
      Vibration.vibrate([0, 40, 60, 60]);
      setDailyClaimed(got);
    }
  };

  const pending = profile ? ProgressManager.pendingCount(profile) : 0;
  const missionsDone = profile
    ? profile.missions.list.filter(m => {
        const d = getMissionDef(m.id);
        return d && m.progress >= d.target;
      }).length
    : 0;
  const nextDay = profile ? ProgressManager.nextDailyDay(profile) : 1;

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={C.skyTop} />

      {/* Nuvens */}
      <View style={[styles.cloud, { top: 120, left: -30, width: 140 }]} />
      <View style={[styles.cloud, { top: 190, right: -40, width: 170 }]} />

      <TopBar profile={profile} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Logo */}
        <Animated.View
          style={[
            styles.brand,
            { transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] },
          ]}
        >
          <Animated.Text
            style={[
              styles.ball,
              { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
            ]}
          >
            ⚽
          </Animated.Text>
          <TitleText style={styles.logo}>FUTARENA</TitleText>
          <View style={styles.seasonTag}>
            <Text style={styles.seasonText}>Temporada 2027</Text>
          </View>
        </Animated.View>

        {/* Gramado com os botões */}
        <View style={styles.pitch}>
          <View style={[styles.stripe, { top: 0 }]} />
          <View style={[styles.stripe, { top: 90 }]} />
          <View style={[styles.stripe, { top: 180 }]} />
          <View style={[styles.stripe, { top: 270 }]} />
          <View style={[styles.stripe, { top: 360 }]} />

          <View style={styles.pitchContent}>
            {hasSavedProgress && (
              <View style={styles.continueRow}>
                <GameButton
                  label="Continuar campeonato"
                  sublabel={savedProgressInfo}
                  icon="🏆"
                  tone="purple"
                  style={{ flex: 1 }}
                  onPress={onContinueArcade}
                />
                <TouchableOpacity
                  style={styles.trashBtn}
                  onPress={() => { SoundManager.playClick(); setShowResetConfirmModal(true); }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 20 }}>🗑️</Text>
                </TouchableOpacity>
              </View>
            )}

            <GameButton label="Jogar agora" sublabel="Partida rápida" icon="⚽" tone="yellow" size="lg" onPress={() => onStartGameMode('quick')} />

            <View style={styles.grid2}>
              <GameButton label="Campeonato" icon="🏆" tone="coral" style={{ flex: 1 }} onPress={() => onStartGameMode('arcade')} />
              <GameButton label="Loja" icon="🛍️" tone="purple" style={{ flex: 1 }} onPress={onOpenShop} />
            </View>

            {/* Resumo de desafios */}
            {profile && (
              <TouchableOpacity activeOpacity={0.9} onPress={() => { SoundManager.playClick(); onOpenChallenges(); }}>
                <WhiteCard style={styles.challengeCard}>
                  <View style={styles.challengeHead}>
                    <Text style={styles.challengeTitle}>🎯 Desafios</Text>
                    {pending > 0 ? (
                      <View style={styles.pendingBadge}>
                        <Text style={styles.pendingText}>{pending} para pegar</Text>
                      </View>
                    ) : (
                      <Text style={styles.challengeArrow}>›</Text>
                    )}
                  </View>
                  <View style={styles.challengeRow}>
                    <Text style={styles.challengeLabel}>
                      {ProgressManager.canClaimDaily(profile)
                        ? `🎁 Prêmio do dia ${nextDay}: ${DAILY_REWARDS[nextDay - 1]} moedas`
                        : `🎁 Sequência de ${profile.daily.streak} dia(s)`}
                    </Text>
                  </View>
                  <Text style={styles.challengeLabel}>Missões de hoje: {missionsDone}/3</Text>
                  <ProgressBar value={missionsDone} max={3} />
                </WhiteCard>
              </TouchableOpacity>
            )}

            <View style={styles.grid2}>
              <GameButton label="Estatísticas" icon="📊" tone="white" size="sm" style={{ flex: 1 }} onPress={onViewStats} />
              <GameButton label="Histórico" icon="🕒" tone="white" size="sm" style={{ flex: 1 }} onPress={onViewHistory} />
            </View>
            <View style={styles.grid2}>
              <GameButton label="Ajustes" icon="⚙️" tone="white" size="sm" style={{ flex: 1 }} onPress={() => setShowSettingsModal(true)} />
              <GameButton label="Como jogar" icon="📖" tone="white" size="sm" style={{ flex: 1 }} onPress={() => setShowRulesModal(true)} />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Prêmio diário */}
      <Modal animationType="fade" transparent visible={showDailyModal} onRequestClose={() => setShowDailyModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={styles.modalCard}>
            <Text style={styles.bigEmoji}>{dailyClaimed ? '🎉' : '🎁'}</Text>
            <Text style={styles.modalTitle}>{dailyClaimed ? `+${dailyClaimed} moedas!` : 'Prêmio diário'}</Text>
            <Text style={styles.modalText}>
              {dailyClaimed
                ? 'Volte amanhã para continuar a sequência. O 7º dia vale 300 moedas!'
                : `Dia ${nextDay} da sequência: ${DAILY_REWARDS[nextDay - 1]} moedas te esperando.`}
            </Text>
            {dailyClaimed ? (
              <GameButton label="Bora jogar" tone="green" onPress={() => { setShowDailyModal(false); setDailyClaimed(0); }} />
            ) : (
              <GameButton label="Resgatar" tone="yellow" onPress={handleClaimDaily} />
            )}
          </WhiteCard>
        </View>
      </Modal>

      {/* Ajustes */}
      <Modal animationType="fade" transparent visible={showSettingsModal} onRequestClose={() => setShowSettingsModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚙️ Ajustes</Text>
            <View style={styles.settingRow}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={styles.settingLabel}>Efeitos sonoros</Text>
                <Text style={styles.settingDesc}>Apito, chutes, gols e torcida.</Text>
              </View>
              <TouchableOpacity
                style={[styles.toggle, { backgroundColor: soundEnabled ? C.grass : '#D5DDEA' }]}
                onPress={handleToggleSound}
                activeOpacity={0.8}
              >
                <View style={[styles.toggleKnob, { alignSelf: soundEnabled ? 'flex-end' : 'flex-start' }]} />
              </TouchableOpacity>
            </View>
            <Text style={styles.versionText}>Versão 2027.2</Text>
            <GameButton label="Fechar" tone="yellow" onPress={() => setShowSettingsModal(false)} />
          </WhiteCard>
        </View>
      </Modal>

      {/* Como jogar */}
      <Modal animationType="slide" transparent visible={showRulesModal} onRequestClose={() => setShowRulesModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={[styles.modalCard, { maxHeight: '85%' }]}>
            <Text style={styles.modalTitle}>📖 Como jogar</Text>
            <ScrollView style={{ flexGrow: 0, marginBottom: 14 }} showsVerticalScrollIndicator={false}>
              {[
                ['⚽ Arena circular', 'Os escudos quicam pela arena e ganham velocidade a cada batida.'],
                ['🔄 Gol giratório', 'O gol gira em volta da arena. O gol sai quando o escudo entra no momento certo.'],
                ['💪 Força (OVR)', 'Times mais fortes puxam mais para o gol, mas zebra acontece!'],
                ['🪙 Moedas', 'Toda partida dá moedas. Use na loja ou no CT do campeonato.'],
                ['🎯 Desafios', 'Prêmio diário, 3 missões por dia e conquistas que liberam itens especiais.'],
              ].map(([t, d]) => (
                <View key={t} style={styles.ruleBox}>
                  <Text style={styles.ruleTitle}>{t}</Text>
                  <Text style={styles.ruleText}>{d}</Text>
                </View>
              ))}
            </ScrollView>
            <GameButton label="Entendi!" tone="yellow" onPress={() => setShowRulesModal(false)} />
          </WhiteCard>
        </View>
      </Modal>

      {/* Zerar campeonato */}
      <Modal animationType="fade" transparent visible={showResetConfirmModal} onRequestClose={() => setShowResetConfirmModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={styles.modalCard}>
            <Text style={styles.bigEmoji}>⚠️</Text>
            <Text style={[styles.modalTitle, { color: C.coralDark }]}>Apagar campeonato?</Text>
            <Text style={styles.modalText}>
              A tabela e as melhorias de OVR do campeonato atual serão apagadas. Suas moedas, itens e conquistas continuam.
            </Text>
            <View style={styles.grid2}>
              <GameButton label="Cancelar" tone="white" style={{ flex: 1 }} onPress={() => setShowResetConfirmModal(false)} />
              <GameButton label="Apagar" tone="coral" style={{ flex: 1 }} onPress={handleConfirmReset} />
            </View>
          </WhiteCard>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  cloud: {
    position: 'absolute',
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  scrollContent: { flexGrow: 1 },
  brand: { alignItems: 'center', marginTop: 4, marginBottom: 14 },
  ball: { fontSize: 40, marginBottom: -4 },
  logo: { fontSize: 50, letterSpacing: 2 },
  seasonTag: {
    backgroundColor: C.yellow,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: 2,
    borderBottomWidth: 3,
    borderBottomColor: C.yellowDark,
  },
  seasonText: { color: C.yellowText, fontFamily: TITLE_FONT, fontSize: 14 },
  pitch: {
    flex: 1,
    backgroundColor: C.grass,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 5,
    borderColor: C.white,
    overflow: 'hidden',
    minHeight: 520,
  },
  stripe: { position: 'absolute', left: 0, right: 0, height: 45, backgroundColor: C.grassStripe },
  pitchContent: { padding: 18, paddingBottom: 36, gap: 12 },
  continueRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  trashBtn: {
    width: 56,
    height: 58,
    borderRadius: 18,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: '#C9D8F0',
  },
  grid2: { flexDirection: 'row', gap: 10 },
  challengeCard: { gap: 6 },
  challengeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  challengeTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 18 },
  challengeArrow: { color: C.inkSoft, fontSize: 26, fontWeight: '900', marginTop: -4 },
  pendingBadge: { backgroundColor: C.coral, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  pendingText: { color: C.white, fontWeight: '900', fontSize: 11 },
  challengeRow: { flexDirection: 'row' },
  challengeLabel: { color: C.inkSoft, fontWeight: '700', fontSize: 12.5 },
  modalOverlay: {
    flex: 1,
    backgroundColor: C.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: { width: '100%', padding: 22, gap: 12 },
  bigEmoji: { fontSize: 54, textAlign: 'center' },
  modalTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 24, textAlign: 'center' },
  modalText: { color: C.inkSoft, fontSize: 14, textAlign: 'center', lineHeight: 20, fontWeight: '600' },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  settingLabel: { color: C.ink, fontWeight: '900', fontSize: 15 },
  settingDesc: { color: C.inkSoft, fontSize: 12, marginTop: 2 },
  toggle: { width: 54, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.white },
  versionText: { color: C.inkSoft, fontSize: 11, textAlign: 'center' },
  ruleBox: { backgroundColor: '#EEF4FF', borderRadius: 14, padding: 12, marginBottom: 8 },
  ruleTitle: { color: C.ink, fontWeight: '900', fontSize: 14, marginBottom: 3 },
  ruleText: { color: C.inkSoft, fontSize: 12.5, lineHeight: 18 },
});
