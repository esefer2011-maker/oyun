import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SERVER_SETTINGS, SEED_CUSTOM_MODES, WEAPONS } from './catalog';
import {
  applyServerSettingsUpdate,
  calculateDamage,
  calculateRatingAverage,
  cancelEscrowOrder,
  confirmEscrowDelivery,
  getAllowedWeaponsForMode,
  getBestFeaturedModes,
  getEffectiveHeadScale,
  isWallhackActive,
  startEscrowPurchase,
  updateQuestProgress,
  validateCheatAction,
} from './rules';
import type { MarketListing, QuestItem } from './types';

test('sv_cheats 0 locks cheats and enforces anti_cheat', () => {
  const updated = applyServerSettingsUpdate(DEFAULT_SERVER_SETTINGS, {
    sv_cheats: 0,
    cheat_aimbot: true,
    cheat_esp: true,
    cheat_triggerbot: true,
  });
  assert.equal(updated.sv_cheats, 0);
  assert.equal(updated.cheat_aimbot, false);
  assert.equal(updated.cheat_esp, false);
  assert.equal(updated.cheat_triggerbot, false);
  assert.equal(updated.anti_cheat, true);

  const check = validateCheatAction(updated, 'aimbot');
  assert.equal(check.allowed, false);
  assert.equal(check.blockedByAntiCheat, true);
});

test('sv_cheats 1 disables anti_cheat and unlocks aimbot/esp/triggerbot', () => {
  const cheatsOn = applyServerSettingsUpdate(DEFAULT_SERVER_SETTINGS, {
    sv_cheats: 1,
    cheat_aimbot: true,
    cheat_esp: true,
  });
  assert.equal(cheatsOn.sv_cheats, 1);
  assert.equal(cheatsOn.anti_cheat, false);
  assert.equal(cheatsOn.cheat_aimbot, true);
  assert.equal(cheatsOn.cheat_esp, true);

  const check = validateCheatAction(cheatsOn, 'aimbot');
  assert.equal(check.allowed, true);
  assert.equal(check.blockedByAntiCheat, false);

  // Turning sv_cheats back to 0 re-enables anti_cheat and wipes cheats
  const cheatsOff = applyServerSettingsUpdate(cheatsOn, { sv_cheats: 0 });
  assert.equal(cheatsOff.anti_cheat, true);
  assert.equal(cheatsOff.cheat_aimbot, false);
  assert.equal(cheatsOff.cheat_esp, false);
});

test('game modes return proper weapon restrictions, bigger head scale, and wallhack state', () => {
  assert.deepEqual(getAllowedWeaponsForMode('only_deagle'), ['deagle']);
  assert.deepEqual(getAllowedWeaponsForMode('only_ak47'), ['ak47']);
  assert.deepEqual(getAllowedWeaponsForMode('only_ssg08'), ['ssg08']);
  assert.deepEqual(getAllowedWeaponsForMode('only_awp'), ['awp']);
  assert.deepEqual(getAllowedWeaponsForMode('only_m4a1'), ['m4a1']);
  assert.deepEqual(getAllowedWeaponsForMode('fun_he_grenade'), ['he_grenade']);

  assert.equal(getEffectiveHeadScale('fun_bigger_head'), 2.4);
  assert.equal(getEffectiveHeadScale('classic'), 1.0);

  assert.equal(isWallhackActive('fun_wallhack', DEFAULT_SERVER_SETTINGS), true);
  assert.equal(isWallhackActive('classic', DEFAULT_SERVER_SETTINGS), false);
});

test('damage calculation respects headshot multiplier', () => {
  const dmgBody = calculateDamage(WEAPONS.ak47, false, 15, DEFAULT_SERVER_SETTINGS);
  const dmgHead = calculateDamage(WEAPONS.ak47, true, 15, DEFAULT_SERVER_SETTINGS);
  assert.equal(dmgBody, 34);
  assert.equal(dmgHead, 85);
});

test('escrow marketplace lifecycle locks funds, confirms delivery, or refunds on cancel', () => {
  const listing: MarketListing = {
    id: 'm1',
    skinId: 'skin_gold_dragon',
    sellerName: 'Satıcı',
    price: 1000,
    status: 'satista',
    createdAt: 1,
  };

  const started = startEscrowPurchase(listing, 'Alıcı', 1500);
  assert.equal(started.ok, true);
  assert.equal(started.nextBuyerCredits, 500);
  assert.equal(started.updatedListing?.status, 'emanette');

  const delivered = confirmEscrowDelivery(started.updatedListing!);
  assert.equal(delivered.ok, true);
  assert.equal(delivered.payoutToSeller, 1000);
  assert.equal(delivered.updatedListing?.status, 'tamamlandi');

  const refunded = cancelEscrowOrder(started.updatedListing!);
  assert.equal(refunded.ok, true);
  assert.equal(refunded.refundToBuyer, 1000);
  assert.equal(refunded.updatedListing?.status, 'satista');
});

test('community rating average, featured sorting, and quest progress work deterministically', () => {
  assert.equal(calculateRatingAverage([5, 4, 5]), 4.7);
  const featured = getBestFeaturedModes(SEED_CUSTOM_MODES, 2);
  assert.equal(featured.length, 2);
  assert.ok(featured[0].avgRating >= featured[1].avgRating);

  const quests: QuestItem[] = [
    {
      id: 'q1',
      title: 'Test',
      description: 'Desc',
      period: 'günlük',
      metric: 'kills',
      target: 5,
      progress: 3,
      rewardCredits: 100,
      claimed: false,
    },
  ];
  const next = updateQuestProgress(quests, { kills: 4 });
  assert.equal(next[0].progress, 5);
});
