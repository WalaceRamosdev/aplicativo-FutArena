import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, SKY_GRADIENT, TITLE_FONT } from '../theme';
import { TopBar, GameButton, WhiteCard } from '../components/ui';
import { COSMETICS, COSMETIC_TYPE_LABEL, CosmeticItem, CosmeticType } from '../cosmetics';
import { ProgressManager, useProfile, levelFromXp, ACHIEVEMENTS } from '../progress';
import { SoundManager } from '../sound';

const TABS: CosmeticType[] = ['pitch', 'celebration', 'scoreboard'];

function Preview({ item }: { item: CosmeticItem }) {
  if (item.type === 'pitch' && item.pitch) {
    return (
      <View style={[styles.pitchPreview, { backgroundColor: item.pitch.base, borderColor: item.pitch.border }]}>
        <View style={[styles.pitchStripe, { backgroundColor: item.pitch.stripe, top: 10 }]} />
        <View style={[styles.pitchStripe, { backgroundColor: item.pitch.stripe, top: 34 }]} />
        <View style={[styles.pitchLine, { backgroundColor: item.pitch.lines }]} />
        <View style={[styles.pitchCircle, { borderColor: item.pitch.lines }]} />
      </View>
    );
  }
  if (item.type === 'celebration' && item.celebration) {
    return (
      <View style={[styles.celPreview, { backgroundColor: item.celebration.background }]}>
        {item.celebration.particles.slice(0, 4).map((c, i) => (
          <View
            key={c + i}
            style={[styles.confetti, { backgroundColor: c, left: 8 + i * 13, top: i % 2 ? 8 : 18, transform: [{ rotate: `${i * 35}deg` }] }]}
          />
        ))}
        <Text style={styles.celTitle} numberOfLines={1}>{item.celebration.title}</Text>
      </View>
    );
  }
  if (item.scoreboard) {
    return (
      <View style={styles.sbPreview}>
        <View style={[styles.sbSide, { backgroundColor: item.scoreboard.left[0] }]} />
        <View style={[styles.sbCenter, { backgroundColor: item.scoreboard.center }]}>
          <Text style={styles.sbScore}>2-1</Text>
        </View>
        <View style={[styles.sbSide, { backgroundColor: item.scoreboard.right[0] }]} />
      </View>
    );
  }
  return null;
}

export default function ShopScreen({ onBack }: { onBack: () => void }) {
  const profile = useProfile();
  const [tab, setTab] = useState<CosmeticType>('pitch');
  const [message, setMessage] = useState<string>('');

  if (!profile) return <LinearGradient colors={SKY_GRADIENT} style={{ flex: 1 }} />;
  const level = levelFromXp(profile.xp).level;

  const handleBuy = async (item: CosmeticItem) => {
    const res = await ProgressManager.buyItem(item.id);
    if (res === 'ok') {
      SoundManager.playGoal();
      Vibration.vibrate([0, 40, 60, 40]);
      await ProgressManager.equip(item.id);
      setMessage(`${item.name} comprado e equipado!`);
    } else if (res === 'sem_moedas') {
      setMessage(`Faltam ${item.price - profile.coins} moedas. Jogue partidas e complete missões!`);
    } else if (res === 'bloqueado') {
      setMessage('Item ainda bloqueado.');
    }
  };

  const items = COSMETICS.filter(c => c.type === tab);

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <TopBar profile={profile} onBack={onBack} title="Loja" />

      <View style={styles.tabs}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t}
            onPress={() => { SoundManager.playClick(); setTab(t); setMessage(''); }}
            style={[styles.tab, tab === t && styles.tabActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{COSMETIC_TYPE_LABEL[t].toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {message ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{message}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {items.map(item => {
          const owned = profile.owned.includes(item.id);
          const equipped = profile.equipped[item.type] === item.id;
          const levelLocked = !owned && item.minLevel && level < item.minLevel;
          const achievement = item.achievement ? ACHIEVEMENTS.find(a => a.id === item.achievement) : null;

          return (
            <WhiteCard key={item.id} style={[styles.itemCard, equipped && styles.itemCardEquipped]}>
              <Preview item={item} />
              <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.itemDesc} numberOfLines={2}>{item.description}</Text>

              {equipped ? (
                <View style={styles.equippedTag}>
                  <Text style={styles.equippedText}>✓ EQUIPADO</Text>
                </View>
              ) : owned ? (
                <GameButton label="Equipar" tone="mint" size="sm" onPress={() => ProgressManager.equip(item.id)} />
              ) : achievement ? (
                <View style={styles.lockTag}>
                  <Text style={styles.lockText}>🔒 Conquista: {achievement.title}</Text>
                </View>
              ) : levelLocked ? (
                <View style={styles.lockTag}>
                  <Text style={styles.lockText}>🔒 Nível {item.minLevel}</Text>
                </View>
              ) : (
                <GameButton
                  label={`🪙 ${item.price}`}
                  tone={profile.coins >= item.price ? 'yellow' : 'white'}
                  size="sm"
                  onPress={() => handleBuy(item)}
                />
              )}
            </WhiteCard>
          );
        })}
        <Text style={styles.footNote}>Itens visuais não mudam o resultado da partida.</Text>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 18,
    marginTop: 8,
    backgroundColor: C.cardStrong,
    borderRadius: 4,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 4, alignItems: 'center' },
  tabActive: { backgroundColor: C.white },
  tabText: { color: C.textSoft, fontFamily: TITLE_FONT, fontSize: 16, letterSpacing: 0.5 },
  tabTextActive: { color: C.ink },
  toast: {
    marginHorizontal: 18,
    marginTop: 10,
    backgroundColor: C.ink,
    borderRadius: 4,
    padding: 10,
  },
  toastText: { color: C.white, fontWeight: '700', fontSize: 12.5, textAlign: 'center' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 18,
    rowGap: 14,
  },
  itemCard: { width: '48%', alignItems: 'stretch', gap: 6 },
  itemCardEquipped: { borderLeftColor: C.yellow, backgroundColor: '#FFFBEA' },
  itemName: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 18, marginTop: 4 },
  itemDesc: { color: C.inkSoft, fontSize: 11, minHeight: 28 },
  equippedTag: { backgroundColor: '#DDF5E2', borderRadius: 4, paddingVertical: 10, alignItems: 'center', marginTop: 5 },
  equippedText: { color: C.grassDark, fontFamily: TITLE_FONT, fontSize: 16 },
  lockTag: { backgroundColor: '#EEF2F8', borderRadius: 4, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', marginTop: 5 },
  lockText: { color: C.inkSoft, fontWeight: '800', fontSize: 11, textAlign: 'center' },
  footNote: { width: '100%', color: C.textSoft, fontSize: 11, textAlign: 'center', marginTop: 4, marginBottom: 24 },
  pitchPreview: { height: 64, borderRadius: 4, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pitchStripe: { position: 'absolute', left: 0, right: 0, height: 12 },
  pitchLine: { position: 'absolute', left: '50%', width: 2, top: 0, bottom: 0 },
  pitchCircle: { width: 26, height: 26, borderRadius: 4, borderWidth: 2 },
  celPreview: { height: 64, borderRadius: 4, overflow: 'hidden', justifyContent: 'flex-end', padding: 6 },
  confetti: { position: 'absolute', width: 9, height: 14, borderRadius: 2 },
  celTitle: { color: C.white, fontFamily: TITLE_FONT, fontSize: 16, textAlign: 'right' },
  sbPreview: { height: 64, borderRadius: 4, backgroundColor: '#EEF2F8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8 },
  sbSide: { flex: 1, height: 26, borderRadius: 6, transform: [{ skewX: '-15deg' }] },
  sbCenter: { paddingHorizontal: 8, height: 32, borderRadius: 8, justifyContent: 'center' },
  sbScore: { color: C.white, fontFamily: TITLE_FONT, fontSize: 15 },
});
