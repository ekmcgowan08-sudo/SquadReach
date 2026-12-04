/* The night's final standings, in a line — what everyone is pushed when the
   night closes. With Supabase the database writes it from the approved
   points (final_standings_line); this is the same line, for the demo and
   for the leader who closes the night. */
import { fmt, standings } from '@/lib/scoring';
import type { Category, LedgerEntry, MinistryConfig, Team } from '@/lib/types/model';

export function finalStandingsLine(teams: Team[], cats: Category[], ledger: LedgerEntry[]): string | null {
  const rows = standings(teams, cats, ledger);
  if (!rows.length) return null;
  const level = rows.length > 1 && rows[0].total === rows[1].total;
  return rows.map((r) => r.name + ' ' + fmt(r.total)).join(' · ') + ' — ' + (level ? 'level at the top.' : rows[0].name + ' leads.');
}

/** The push's title: the week the night is, if it's one of the season's. */
export function finalTitle(cfg: Pick<MinistryConfig, 'meetingDates'>, night: string): string {
  const i = cfg.meetingDates.indexOf(night);
  return i < 0 ? 'Tonight is in the books' : 'Week ' + (i + 1) + ' is in the books';
}
