import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CARDS, getCard, SIGNATURES_BY_CHAR } from '../src/data/cards';
import { FACTION_IDS } from '../src/data/factions';
import { searchCharacters } from '../src/data/roster';
import { PLAYABLE_BY_FACTION, PLAYABLE_ROSTER } from '../src/data/roster/playableRoster';
import { STREET_BOSSES } from '../src/data/streetBosses';
import { getRelic } from '../src/data/relics';
import { describeCard } from '../src/rules/cardRules';

const OFFICIAL: Record<string, string[]> = {
  VANGUARD: ['右鋭', '炳漢', '虹胤', '貫成'], AEGIS: ['鑫鎧', '城礫', '峻欽', '勁樺'], CIPHER: ['釋弘', '官儀', '硯帛', '辛符'],
  GALE: ['雁序', '楷輒', '勇志', '裳婷'], BLOOM: ['雨槐', '盟煦', '茈菘', '彙靈'], AEON: ['衛亭', '郡埕', '陰嚎', '鷹橡'],
};
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

describe('名單完整性', () => {
  it('24 位可玩角色 = 6 派系 × 4，字形與正式名單逐字一致', () => {
    expect(PLAYABLE_ROSTER).toHaveLength(24);
    for (const f of FACTION_IDS) expect(PLAYABLE_BY_FACTION[f].map((c) => c.codeName)).toEqual(OFFICIAL[f]);
  });
  it('右鋭的「鋭」是 U+92ED，不是 U+92B3', () => {
    expect(PLAYABLE_ROSTER[0]!.codeName.codePointAt(1)).toBe(0x92ed);
  });
  it('6 位街區首領且無地方傳奇', () => {
    expect(STREET_BOSSES.map((b) => b.codeName)).toEqual(['緻璞', '哨虞', '哨騎', '鴻罡', '崇役', '鼎渝']);
    const data = walk('src').map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(data).not.toMatch(/地方傳奇|localLegend/i);
  });
  it('別名可搜尋到正式角色', () => {
    for (const [q, name] of [['鎮劫', '官儀'], ['彥帛', '硯帛'], ['凱輒', '楷輒'], ['勇智', '勇志'], ['右銳', '右鋭']]) {
      expect(searchCharacters(q!).map((c) => c.codeName)).toEqual([name]);
    }
  });
  it('每位角色至少 4 張簽名牌，且恰有一張大招與稱號表同名', () => {
    for (const c of PLAYABLE_ROSTER) {
      const sig = SIGNATURES_BY_CHAR.get(c.id)!;
      expect(sig.length).toBeGreaterThanOrEqual(4);
      expect(sig.filter((x) => x.isUlt).map((x) => x.nameZh)).toEqual([c.ultNameZh]);
    }
  });
  it('雙生組：3 組可玩各 2 人', () => {
    const g = (id: string) => PLAYABLE_ROSTER.filter((c) => c.twinGroupId === id).map((c) => c.codeName);
    expect(g('TWIN_CLIFF')).toEqual(['峻欽', '勁樺']);
    expect(g('TWIN_SPEAR_INK')).toEqual(['辛符', '郡埕']);
    expect(g('TWIN_FINALE')).toEqual(['陰嚎', '鷹橡']);
  });
  it('卡牌 id 不重複、首領牌組與遺物皆有定義、描述可產生', () => {
    expect(new Set(ALL_CARDS.map((c) => c.id)).size).toBe(ALL_CARDS.length);
    for (const b of STREET_BOSSES) { b.deck.forEach(getCard); if (b.rewardRelicId) getRelic(b.rewardRelicId); }
    for (const c of ALL_CARDS) expect(describeCard({ cardId: c.id, up: true })).not.toMatch(/undefined|NaN/);
  });
});

describe('架構邊界', () => {
  it('core / rules / data 不匯入渲染、DOM、網路，也不用 Math.random / Date.now', () => {
    for (const f of ['src/core', 'src/rules', 'src/data'].flatMap(walk)) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/from ['"](three|preact|firebase|@preact)/);
      expect(s, f).not.toMatch(/from ['"].*\/(render|audio|ui|network|debug)\//);
      expect(s, f).not.toMatch(/Math\.random|Date\.now|performance\.now|\bdocument\.|\bwindow\.[a-z]+\(/);
    }
  });
});
