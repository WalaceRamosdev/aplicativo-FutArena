import React, { useState, useEffect, useRef, useContext } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Modal, StatusBar, Animated, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SoundManager } from '../sound';
import { C, SKY_GRADIENT, TITLE_FONT, LABEL_FONT } from '../theme';
import { GameButton, TopBar, TitleText, WhiteCard, ProgressBar, TeamAccentContext, MatchStyleToggle } from '../components/ui';
import { getFavoriteTeam } from '../teamTheme';
import { TeamShield } from './SelectionScreen';
import { ProgressManager, useProfile, getMissionDef, DAILY_REWARDS } from '../progress';

interface MenuScreenProps {
  onStartGameMode: (mode: 'quick' | 'arcade') => void;
  onContinueArcade: () => void;
  onViewStats: () => void;
  onViewHistory: () => void;
  onOpenShop: () => void;
  onOpenChallenges: () => void;
  onOpenFavorite: () => void;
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
  onOpenFavorite,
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

  // Logo com leve pulsação
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    SoundManager.init().then(() => setSoundEnabled(SoundManager.getSoundEnabled()));
    ProgressManager.refreshDay();
    Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Primeira abertura: pergunta o time do coração antes de tudo
  useEffect(() => {
    if (profile && !profile.favoriteAsked) {
      ProgressManager.markFavoriteAsked();
      onOpenFavorite();
    }
  }, [!!profile]);

  useEffect(() => {
    if (profile && profile.favoriteAsked && !dailyPopupShown && ProgressManager.canClaimDaily(profile)) {
      dailyPopupShown = true;
      setShowDailyModal(true);
    }
  }, [profile?.daily.lastClaim, !!profile, profile?.favoriteAsked]);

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
  const favorite = getFavoriteTeam(profile?.favoriteTeam);
  const accent = useContext(TeamAccentContext);

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={C.grassTop} />


      <TopBar profile={profile} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Logo em estilo placar de transmissão */}
        <Animated.View
          style={[
            styles.brand,
            { opacity: float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) },
          ]}
        >
          <Text style={styles.kicker}>SIMULADOR DE FUTEBOL</Text>
          <TitleText style={styles.logo}>
            FUT<Text style={{ color: C.yellow }}>ARENA</Text>
          </TitleText>
          <View style={styles.seasonStrip}>
            <View style={styles.seasonAccent} />
            <Text style={styles.seasonText}>TEMPORADA 2027</Text>
            <Text style={styles.seasonSub}>BRASILEIRÃO · ESTADUAIS · LIBERTADORES</Text>
          </View>
        </Animated.View>

        {/* Time do coração: faixa nas cores do clube */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => { SoundManager.playClick(); onOpenFavorite(); }}
          style={styles.favWrap}
        >
          {favorite && accent ? (
            <View style={[styles.favStrip, { backgroundColor: accent.main }]}>
              <View style={[styles.favAccent, { backgroundColor: accent.alt }]} />
              <View style={styles.favShield}>
                <TeamShield team={favorite} size="md" />
              </View>
              <View style={{ flex: 1, transform: [{ skewX: '8deg' }] }}>
                <Text style={[styles.favKicker, { color: accent.text }]}>MEU TIME DO CORAÇÃO</Text>
                <Text style={[styles.favName, { color: accent.text }]} numberOfLines={1}>{favorite.name.toUpperCase()}</Text>
              </View>
              <Text style={[styles.favChange, { color: accent.text }]}>TROCAR</Text>
            </View>
          ) : (
            <View style={[styles.favStrip, { backgroundColor: C.navy }]}>
              <View style={[styles.favAccent, { backgroundColor: C.yellow }]} />
              <View style={{ flex: 1, transform: [{ skewX: '8deg' }], paddingVertical: 6 }}>
                <Text style={[styles.favKicker, { color: C.yellow }]}>PERSONALIZE O APP</Text>
                <Text style={[styles.favName, { color: C.white }]}>ESCOLHER TIME DO CORAÇÃO</Text>
              </View>
              <Text style={[styles.favChange, { color: C.yellow }]}>›</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Gramado com os botões */}
        <View>
          <View style={styles.pitchContent}>
            {hasSavedProgress && (
              <View style={styles.continueRow}>
                <GameButton
                  label="Continuar campeonato"
                  sublabel={savedProgressInfo}
                  tone="navy"
                  style={{ flex: 1 }}
                  onPress={onContinueArcade}
                />
                <TouchableOpacity
                  style={styles.trashBtn}
                  onPress={() => { SoundManager.playClick(); setShowResetConfirmModal(true); }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 22, color: C.white, fontWeight: '900', transform: [{ skewX: '8deg' }] }}>✕</Text>
                </TouchableOpacity>
              </View>
            )}

            <MatchStyleToggle />

            <GameButton
              label="Jogar agora"
              sublabel={profile?.matchStyle === 'craque' ? 'Partida rápida · Modo Craque' : 'Partida rápida · Arena clássica'}
              tone="team"
              size="lg"
              onPress={() => onStartGameMode('quick')}
            />

            <View style={styles.grid2}>
              <GameButton label="Campeonato" tone="navy" style={{ flex: 1 }} onPress={() => onStartGameMode('arcade')} />
              <GameButton label="Loja" tone="white" style={{ flex: 1 }} onPress={onOpenShop} />
            </View>

            {/* Resumo de desafios */}
            {profile && (
              <TouchableOpacity activeOpacity={0.9} onPress={() => { SoundManager.playClick(); onOpenChallenges(); }}>
                <WhiteCard style={styles.challengeCard}>
                  <View style={styles.challengeHead}>
                    <Text style={styles.challengeTitle}>DESAFIOS DO DIA</Text>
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
                        ? `Prêmio do dia ${nextDay}: ${DAILY_REWARDS[nextDay - 1]} moedas`
                        : `Sequência de ${profile.daily.streak} dia(s) seguidos`}
                    </Text>
                  </View>
                  <Text style={styles.challengeLabel}>Missões de hoje: {missionsDone}/3</Text>
                  <ProgressBar value={missionsDone} max={3} />
                </WhiteCard>
              </TouchableOpacity>
            )}

            <View style={styles.grid2}>
              <GameButton label="Estatísticas" tone="navy" size="sm" style={{ flex: 1 }} onPress={onViewStats} />
              <GameButton label="Histórico" tone="navy" size="sm" style={{ flex: 1 }} onPress={onViewHistory} />
            </View>
            <View style={styles.grid2}>
              <GameButton label="Ajustes" tone="navy" size="sm" style={{ flex: 1 }} onPress={() => setShowSettingsModal(true)} />
              <GameButton label="Como jogar" tone="navy" size="sm" style={{ flex: 1 }} onPress={() => setShowRulesModal(true)} />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Prêmio diário */}
      <Modal animationType="fade" transparent visible={showDailyModal} onRequestClose={() => setShowDailyModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>{dailyClaimed ? `+${dailyClaimed} MOEDAS` : 'PRÊMIO DIÁRIO'}</Text>
            <Text style={styles.modalText}>
              {dailyClaimed
                ? 'Volte amanhã para continuar a sequência. O 7º dia vale 300 moedas!'
                : `Dia ${nextDay} da sequência: ${DAILY_REWARDS[nextDay - 1]} moedas te esperando.`}
            </Text>
            {dailyClaimed ? (
              <GameButton label="Bora jogar" tone="navy" onPress={() => { setShowDailyModal(false); setDailyClaimed(0); }} />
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
            <Text style={styles.modalTitle}>AJUSTES</Text>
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
            <Text style={styles.versionText}>Versão 2027.3</Text>
            <GameButton label="Fechar" tone="yellow" onPress={() => setShowSettingsModal(false)} />
          </WhiteCard>
        </View>
      </Modal>

      {/* Como jogar */}
      <Modal animationType="slide" transparent visible={showRulesModal} onRequestClose={() => setShowRulesModal(false)}>
        <View style={styles.modalOverlay}>
          <WhiteCard style={[styles.modalCard, { maxHeight: '85%' }]}>
            <Text style={styles.modalTitle}>COMO JOGAR</Text>
            <ScrollView style={{ flexGrow: 0, marginBottom: 14 }} showsVerticalScrollIndicator={false}>
              {[
                ['Dois jeitos de jogar', 'Na Arena clássica você assiste aos escudos disputando a arena giratória. No Modo Craque você é o técnico e o craque: escolhe a tática, cuida do fôlego e decide os lances.'],
                ['Lances decisivos', 'No Modo Craque o jogo para nos lances importantes. Toque na hora certa na barra, escolha o canto do chute ou pule para defender.'],
                ['Tática e fôlego', 'Ataque total cria mais chances, mas cansa e deixa a defesa aberta. Faça substituições para recuperar o fôlego.'],
                ['Pênaltis', 'Empate na partida rápida do Modo Craque vai para os pênaltis. O goleiro rival tem manias: observe.'],
                ['Arena circular', 'Os escudos quicam pela arena e ganham velocidade a cada batida.'],
                ['Gol giratório', 'Depois do primeiro gol, o campo gira. O gol sai quando o escudo entra no momento certo.'],
                ['Força (OVR)', 'Times mais fortes puxam mais para o gol, mas zebra acontece!'],
                ['Moedas', 'Toda partida dá moedas. Use na loja ou no CT do campeonato.'],
                ['Desafios', 'Prêmio diário, 3 missões por dia e conquistas que liberam itens especiais.'],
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
            <Text style={[styles.modalTitle, { color: C.redDark }]}>APAGAR CAMPEONATO?</Text>
            <Text style={styles.modalText}>
              A tabela e as melhorias de OVR do campeonato atual serão apagadas. Suas moedas, itens e conquistas continuam.
            </Text>
            <View style={styles.grid2}>
              <GameButton label="Cancelar" tone="white" style={{ flex: 1 }} onPress={() => setShowResetConfirmModal(false)} />
              <GameButton label="Apagar" tone="red" style={{ flex: 1 }} onPress={handleConfirmReset} />
            </View>
          </WhiteCard>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  brand: { alignItems: 'center', marginTop: 18, marginBottom: 26 },
  kicker: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 13, letterSpacing: 4 },
  logo: { fontSize: 64, letterSpacing: 2, marginTop: -4 },
  seasonStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.navy,
    paddingVertical: 6,
    paddingRight: 14,
    marginTop: 4,
    gap: 10,
    transform: [{ skewX: '-8deg' }],
  },
  seasonAccent: { width: 6, alignSelf: 'stretch', backgroundColor: C.yellow },
  seasonText: { color: C.yellow, fontFamily: TITLE_FONT, fontSize: 16, letterSpacing: 1 },
  seasonSub: { color: C.white, fontFamily: LABEL_FONT, fontSize: 11, letterSpacing: 1 },
  favWrap: { paddingHorizontal: 22, marginBottom: 18 },
  favStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 14,
    paddingVertical: 6,
    borderRadius: 4,
    overflow: 'hidden',
    transform: [{ skewX: '-8deg' }],
  },
  favAccent: { width: 7, alignSelf: 'stretch' },
  favShield: { transform: [{ skewX: '8deg' }] },
  favKicker: { fontFamily: LABEL_FONT, fontSize: 11, letterSpacing: 2, opacity: 0.85 },
  favName: { fontFamily: TITLE_FONT, fontSize: 24, letterSpacing: 0.5 },
  favChange: { fontFamily: TITLE_FONT, fontSize: 15, letterSpacing: 1, transform: [{ skewX: '8deg' }] },
  pitchContent: { paddingHorizontal: 20, paddingBottom: 36, gap: 12 },
  continueRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  trashBtn: {
    width: 52,
    height: 56,
    borderRadius: 4,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: '-8deg' }],
  },
  grid2: { flexDirection: 'row', gap: 10 },
  challengeCard: { gap: 6 },
  challengeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  challengeTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 20, letterSpacing: 0.5 },
  challengeArrow: { color: C.inkSoft, fontSize: 26, fontWeight: '900', marginTop: -4 },
  pendingBadge: { backgroundColor: C.red, borderRadius: 3, paddingHorizontal: 10, paddingVertical: 3 },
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
  modalCard: { width: '100%', padding: 22, gap: 12, borderLeftColor: C.yellow },
  bigEmoji: { fontSize: 54, textAlign: 'center' },
  modalTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 28, textAlign: 'center', letterSpacing: 1 },
  modalText: { color: C.inkSoft, fontSize: 14, textAlign: 'center', lineHeight: 20, fontWeight: '600' },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  settingLabel: { color: C.ink, fontWeight: '900', fontSize: 15 },
  settingDesc: { color: C.inkSoft, fontSize: 12, marginTop: 2 },
  toggle: { width: 54, height: 30, borderRadius: 4, padding: 3, justifyContent: 'center' },
  toggleKnob: { width: 24, height: 24, borderRadius: 3, backgroundColor: C.white },
  versionText: { color: C.inkSoft, fontSize: 11, textAlign: 'center' },
  ruleBox: { backgroundColor: '#EEF3EF', borderRadius: 4, padding: 12, marginBottom: 8 },
  ruleTitle: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 17, marginBottom: 2 },
  ruleText: { color: C.inkSoft, fontSize: 12.5, lineHeight: 18 },
});
