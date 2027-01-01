// Unit tests for the larger library, the new kinds and the mixed proposals.
// Run `npm test`; scripts/test.mjs compiles src/quests.ts and src/match.ts into .test-build.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const buildDir = process.env.FILM_TEST_BUILD ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-build');
const require = createRequire(import.meta.url);
const { quests } = require(path.join(buildDir, 'quests.js'));
const { DEFAULT_PREFS, proposeQuests, nextProposalSeed } = require(path.join(buildDir, 'match.js'));
const { strings, KIND_KEYS } = require(path.join(buildDir, 'i18n.js'));

const NEW_KINDS = ['randomtrip', 'geocaching', 'cookbattle', 'sunrise', 'nearby', 'creative', 'social', 'dare'];
const ids = (list) => list.map((entry) => entry.quest.id);

test('the library has sixteen labelled kinds with at least ten quests each', () => {
  assert.equal(KIND_KEYS.length, 16);
  assert.ok(quests.length >= 170, `expected at least 170 quests, got ${quests.length}`);
  assert.equal(new Set(quests.map((q) => q.id)).size, quests.length, 'quest ids must stay unique');
  for (const kind of KIND_KEYS) {
    const list = quests.filter((q) => q.kind === kind);
    assert.ok(list.length >= 10, `${kind} has only ${list.length} quests`);
    assert.ok(strings.de.options.kind[kind].length > 0 && strings.en.options.kind[kind].length > 0, `${kind} needs labels`);
  }
  for (const kind of NEW_KINDS) {
    const list = quests.filter((q) => q.kind === kind);
    assert.ok(list.length >= 12, `${kind} should bring twelve new quests`);
    for (const q of list) {
      assert.equal(q.reach, 'near', `${q.id} must be a near quest`);
      assert.equal(q.area, 'dach', `${q.id} needs a DACH area`);
      assert.equal(q.cost.level, 'low', `${q.id} must be in the low budget`);
      assert.ok(q.cost.min >= 0 && q.cost.max <= 500, `${q.id} cost must stay low`);
    }
  }
  for (const q of quests.filter((item) => item.kind === 'cookbattle')) {
    assert.ok(!q.who.includes('solo'), `${q.id} is a group quest`);
    assert.ok(q.who.includes('friends'), `${q.id} needs friends`);
  }
});

test('near weekend and low budget put small quests on top, mixed across kinds', () => {
  const prefs = { ...DEFAULT_PREFS, who: 'friends', duration: 'weekend', budget: 'low', reach: 'near', kind: 'thruhike', fitness: 'mid' };
  for (const seed of [3, 11, 29]) {
    const top = proposeQuests(quests, prefs, seed).slice(0, 10);
    const small = top.filter((entry) => entry.quest.duration === 'weekend' && entry.quest.reach === 'near' && entry.quest.cost.level === 'low');
    assert.ok(small.length >= 9, `seed ${seed}: only ${small.length} of the top ten are small weekend quests`);
    for (const entry of top) assert.ok(entry.fit.score >= 7, `${entry.quest.id} should fit small prefs`);
    const kinds = top.map((entry) => entry.quest.kind);
    assert.ok(new Set(kinds).size >= 4, `top ten mixed only ${new Set(kinds).size} kinds`);
    assert.ok(kinds.some((kind) => kind !== 'thruhike'), 'the matching kind must not push out the mix');
    for (let i = 1; i < kinds.length; i += 1) assert.notEqual(kinds[i], kinds[i - 1], `kind ${kinds[i]} repeats in the top ten`);
  }
});

test('one seed gives one order and different seeds give different lists', () => {
  const prefs = { ...DEFAULT_PREFS, who: 'friends', duration: 'weekend', budget: 'low', reach: 'near', kind: 'nearby', fitness: 'mid' };
  assert.deepEqual(ids(proposeQuests(quests, prefs, 7)), ids(proposeQuests(quests, prefs, 7)), 'same seed, same order');
  assert.equal(proposeQuests(quests, prefs, 7).length, quests.length, 'every quest is proposed once');
  const topTwelve = new Set([1, 2, 3, 4, 5, 6].map((seed) => ids(proposeQuests(quests, prefs, seed)).slice(0, 12).join('|')));
  assert.ok(topTwelve.size >= 5, `expected varied lists, got ${topTwelve.size}`);
  const fullOrders = new Set([1, 2, 3, 4, 5, 6].map((seed) => ids(proposeQuests(quests, prefs, seed)).join('|')));
  assert.equal(fullOrders.size, 6, 'every seed should give its own full order');
});

test('the next seed changes the list and excluded quests never return', () => {
  const prefs = DEFAULT_PREFS;
  const before = ids(proposeQuests(quests, prefs, 42)).slice(0, 15);
  const next = nextProposalSeed(quests, prefs, [], before, 42);
  assert.notEqual(next, 42);
  assert.notDeepEqual(ids(proposeQuests(quests, prefs, next)).slice(0, 15), before, 'the next seed must show another list');
  const saved = [quests[0].id, quests[1].id, quests[2].id];
  const dismissed = [quests[10].id, quests[20].id];
  const exclude = [...saved, ...dismissed];
  const after = proposeQuests(quests, prefs, 5, exclude);
  assert.equal(after.length, quests.length - exclude.length, 'saved and dismissed quests leave the pool');
  assert.ok(after.every((entry) => !exclude.includes(entry.quest.id)), 'excluded quests must not be proposed');
  assert.equal(new Set(ids(after)).size, after.length, 'no duplicates after excluding');
  const full = ids(proposeQuests(quests, prefs, 5));
  const remaining = full.filter((id) => !exclude.includes(id));
  const kept = ids(after).filter((id, index) => id === remaining[index]).length;
  assert.ok(kept >= remaining.length - 3, `excluding quests moved ${remaining.length - kept} cards, expected at most 3`);
  assert.deepEqual(ids(after).slice(0, 15), remaining.slice(0, 15), 'the top of the list must stay put when quests are excluded');
});
