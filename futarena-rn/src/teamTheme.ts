import { Team } from './types';
import {
  brazilianTeams,
  libertadoresTeams,
  paulistaTeams,
  cariocaTeams,
  gauchoTeams,
  mineiroTeams,
  paranaenseTeams,
  findTeamById,
} from './teams';
import { C } from './theme';

// Todos os clubes que podem ser "time do coração" (sem seleções), sem repetir
export const ALL_CLUBS: Team[] = (() => {
  const seen = new Set<string>();
  const out: Team[] = [];
  [brazilianTeams, paulistaTeams, cariocaTeams, gauchoTeams, mineiroTeams, paranaenseTeams, libertadoresTeams]
    .flat()
    .forEach(t => {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    });
  return out;
})();

function luminance(hex: string) {
  const h = hex.replace('#', '');
  if (h.length < 6) return 1;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export interface TeamAccent {
  main: string; // cor forte do clube (faixas, botão principal)
  text: string; // texto legível sobre a cor forte
  alt: string; // segunda cor, para filetes
}

// Muitos clubes têm branco como cor principal; a cor marcante costuma ser a outra
export function getTeamAccent(team: Team | undefined | null): TeamAccent | null {
  if (!team) return null;
  const colors = [team.secondaryColor, team.primaryColor].filter(Boolean);
  const strong = colors.find(c => luminance(c) < 0.75) ?? C.navy;
  const other = colors.find(c => c !== strong) ?? C.white;
  const text = luminance(strong) > 0.45 ? C.navy : C.white;
  // Filete precisa contrastar com a cor forte
  const alt = Math.abs(luminance(other) - luminance(strong)) < 0.2 ? (text === C.white ? C.white : C.navy) : other;
  return { main: strong, text, alt };
}

export function getFavoriteTeam(id: string | null | undefined): Team | undefined {
  return id ? findTeamById(id) : undefined;
}
