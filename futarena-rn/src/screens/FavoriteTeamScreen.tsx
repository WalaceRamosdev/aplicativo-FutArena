import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, SKY_GRADIENT, TITLE_FONT, LABEL_FONT } from '../theme';
import { TopBar, GameButton } from '../components/ui';
import { ProgressManager, useProfile } from '../progress';
import { ALL_CLUBS, getTeamAccent } from '../teamTheme';
import {
  brazilianTeams,
  paulistaTeams,
  cariocaTeams,
  gauchoTeams,
  mineiroTeams,
  paranaenseTeams,
  libertadoresTeams,
} from '../teams';
import { Team } from '../types';
import { TeamShield } from './SelectionScreen';
import { SoundManager } from '../sound';

const FILTERS: { id: string; label: string; teams: Team[] | null }[] = [
  { id: 'todos', label: 'Todos', teams: null },
  { id: 'brasileirao', label: 'Série A', teams: brazilianTeams },
  { id: 'paulista', label: 'SP', teams: paulistaTeams },
  { id: 'carioca', label: 'RJ', teams: cariocaTeams },
  { id: 'mineiro', label: 'MG', teams: mineiroTeams },
  { id: 'gaucho', label: 'RS', teams: gauchoTeams },
  { id: 'paranaense', label: 'PR', teams: paranaenseTeams },
  { id: 'libertadores', label: 'América do Sul', teams: libertadoresTeams },
];

export default function FavoriteTeamScreen({ onBack }: { onBack: () => void }) {
  const profile = useProfile();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('todos');
  const current = profile?.favoriteTeam ?? null;

  const list = useMemo(() => {
    const base = FILTERS.find(f => f.id === filter)?.teams ?? ALL_CLUBS;
    const q = query
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
    const filtered = q
      ? base.filter(t =>
          (t.name + ' ' + t.shortName)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .includes(q)
        )
      : base;
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [query, filter]);

  const choose = async (team: Team) => {
    SoundManager.playWhistle();
    Vibration.vibrate([0, 30, 50, 30]);
    await ProgressManager.setFavorite(team.id);
    onBack();
  };

  return (
    <LinearGradient colors={SKY_GRADIENT} style={styles.container}>
      <TopBar profile={profile} onBack={onBack} title="Time do coração" />

      <Text style={styles.intro}>
        O escudo e as cores do seu time passam a vestir o app: cabeçalho, botão principal e fundo.
      </Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar time"
        placeholderTextColor={C.inkSoft}
        style={styles.search}
        autoCorrect={false}
      />

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[styles.chip, filter === f.id && styles.chipActive]}
              activeOpacity={0.85}
            >
              <Text style={[styles.chipText, filter === f.id && styles.chipTextActive]}>{f.label.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={list}
        keyExtractor={t => t.id}
        contentContainerStyle={styles.list}
        initialNumToRender={14}
        renderItem={({ item }) => {
          const accent = getTeamAccent(item);
          const selected = item.id === current;
          return (
            <TouchableOpacity activeOpacity={0.85} onPress={() => choose(item)}>
              <View style={[styles.row, { borderLeftColor: accent?.main ?? C.grass }, selected && styles.rowSelected]}>
                <TeamShield team={item} size="md" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.teamName}>{item.name.toUpperCase()}</Text>
                  <Text style={styles.teamMeta}>OVR {item.overall}</Text>
                </View>
                <View style={[styles.swatch, { backgroundColor: item.primaryColor }]} />
                <View style={[styles.swatch, { backgroundColor: item.secondaryColor }]} />
                {selected && <Text style={styles.check}>✓</Text>}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>Nenhum time encontrado.</Text>}
        ListFooterComponent={
          current ? (
            <GameButton
              label="Torcer sem time"
              tone="white"
              size="sm"
              style={{ marginTop: 8 }}
              onPress={async () => {
                await ProgressManager.setFavorite(null);
                onBack();
              }}
            />
          ) : null
        }
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  intro: { color: C.textSoft, fontFamily: LABEL_FONT, fontSize: 14, paddingHorizontal: 20, marginBottom: 10 },
  search: {
    marginHorizontal: 18,
    backgroundColor: C.white,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: C.ink,
    fontWeight: '700',
  },
  chips: { paddingHorizontal: 18, paddingVertical: 10, gap: 8 },
  chip: { backgroundColor: C.cardStrong, borderRadius: 3, paddingHorizontal: 12, paddingVertical: 7, transform: [{ skewX: '-8deg' }] },
  chipActive: { backgroundColor: C.yellow },
  chipText: { color: C.white, fontFamily: TITLE_FONT, fontSize: 15, letterSpacing: 0.5 },
  chipTextActive: { color: C.yellowText },
  list: { paddingHorizontal: 18, paddingBottom: 40, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.white,
    borderRadius: 6,
    padding: 10,
    borderLeftWidth: 6,
  },
  rowSelected: { backgroundColor: '#FFFBEA' },
  teamName: { color: C.ink, fontFamily: TITLE_FONT, fontSize: 19 },
  teamMeta: { color: C.inkSoft, fontFamily: LABEL_FONT, fontSize: 12 },
  swatch: { width: 14, height: 26, borderWidth: 1, borderColor: '#D5DCE4' },
  check: { color: C.grassDark, fontSize: 22, fontWeight: '900', marginLeft: 4 },
  empty: { color: C.textSoft, textAlign: 'center', marginTop: 20 },
});
