import { describe, expect, it } from 'vitest';
import { finalStandingsLine, finalTitle } from '@/lib/final-line';
import type { Category, LedgerEntry, Team } from '@/lib/types/model';

const team = (id: string, name: string, sort: number): Team => ({ id, name, color: '#000', mascotName: '', mascotStory: '', sort });
const teams = [team('y', 'Yellow', 0), team('r', 'Red', 1), team('b', 'Blue', 2), team('g', 'Green', 3)];
const cats: Category[] = [{ id: 'general', label: 'General', color: '#000' } as Category];
const e = (teamId: string, cat: string, amount: number, status: LedgerEntry['status'] = 'approved') => ({ id: Math.random().toString(), team: teamId, cat, amount, status }) as unknown as LedgerEntry;

describe('the night’s final standings line', () => {
  it('is the board as the database reckons it: approved points, no category below zero, highest first', () => {
    const ledger = [e('y', 'general', 1350), e('y', 'verses', -100), e('r', 'general', 300), e('r', 'games', 200), e('b', 'general', 900, 'pending'), e('b', 'spiritwear', 150)];
    expect(finalStandingsLine(teams, cats, ledger)).toBe('Yellow 1,350 · Red 500 · Blue 150 · Green 0 — Yellow leads.');
  });
  it('says so when it is level at the top, and has nothing without squads', () => {
    expect(finalStandingsLine(teams, cats, [e('y', 'general', 500), e('r', 'general', 500)])).toBe('Yellow 500 · Red 500 · Blue 0 · Green 0 — level at the top.');
    expect(finalStandingsLine([], cats, [])).toBeNull();
  });
  it('is titled by the week the night is', () => {
    expect(finalTitle({ meetingDates: ['2026-12-02', '2026-12-09'] }, '2026-12-09')).toBe('Week 2 is in the books');
    expect(finalTitle({ meetingDates: ['2026-12-02'] }, '2026-12-12')).toBe('Tonight is in the books');
  });
});
