import { WEAPONS } from './catalog';
import type {
  AchievementBadge,
  CustomGameMode,
  GameModeId,
  MarketListing,
  PlayerProfile,
  QuestItem,
  ServerSettings,
  WeaponId,
  WeaponSpec,
} from './types';

/**
 * Enforces sv_cheats <-> Anti-Cheat & cheat option rules.
 * - When sv_cheats === 0: Aimbot, ESP, Triggerbot are forced false; Anti-Cheat is active (true).
 * - When sv_cheats === 1: Anti-Cheat is automatically disabled (false) for that room,
 *   and Aimbot/ESP/Triggerbot can be toggled freely.
 */
export function applyServerSettingsUpdate(
  current: ServerSettings,
  patch: Partial<ServerSettings>,
): ServerSettings {
  const next: ServerSettings = {
    ...current,
    ...patch,
  };

  if (patch.sv_cheats === 0) {
    next.sv_cheats = 0;
    next.cheat_aimbot = false;
    next.cheat_esp = false;
    next.cheat_triggerbot = false;
    next.anti_cheat = true;
  } else if (patch.sv_cheats === 1) {
    next.sv_cheats = 1;
    next.anti_cheat = false;
  }

  // If sv_cheats is 0, no cheat feature can ever remain enabled
  if (next.sv_cheats === 0) {
    next.cheat_aimbot = false;
    next.cheat_esp = false;
    next.cheat_triggerbot = false;
    if (patch.anti_cheat === undefined) {
      next.anti_cheat = true;
    }
  } else {
    // When sv_cheats === 1, anti_cheat stays disabled on that server
    next.anti_cheat = false;
  }

  // Clamp numeric settings
  next.mp_maxplayers = Math.max(2, Math.min(16, Math.round(next.mp_maxplayers)));
  next.mp_roundtime = Math.max(60, Math.min(600, Math.round(next.mp_roundtime)));
  next.sv_gravity = Math.max(250, Math.min(1200, Math.round(next.sv_gravity)));
  next.mp_respawn_delay = Math.max(1, Math.min(10, Math.round(next.mp_respawn_delay)));
  next.mp_headshot_multiplier = Math.max(1.5, Math.min(4.0, Number(next.mp_headshot_multiplier)));
  next.mp_bot_count = Math.max(0, Math.min(8, Math.round(next.mp_bot_count)));
  next.sv_tickrate = next.sv_tickrate === 64 ? 64 : 128;

  return next;
}

export function validateCheatAction(
  settings: ServerSettings,
  cheatName: 'aimbot' | 'esp' | 'triggerbot',
): { allowed: boolean; blockedByAntiCheat: boolean; reason: string } {
  if (settings.sv_cheats === 1) {
    const enabled =
      cheatName === 'aimbot'
        ? settings.cheat_aimbot
        : cheatName === 'esp'
          ? settings.cheat_esp
          : settings.cheat_triggerbot;
    if (!enabled) {
      return {
        allowed: false,
        blockedByAntiCheat: false,
        reason: `${cheatName.toUpperCase()} panelden açılmamış.`,
      };
    }
    return {
      allowed: true,
      blockedByAntiCheat: false,
      reason: 'sv_cheats 1 aktif (Anti-Cheat devre dışı).',
    };
  }

  if (settings.anti_cheat) {
    return {
      allowed: false,
      blockedByAntiCheat: true,
      reason: `Anti-Cheat Koruması: sv_cheats 0 iken ${cheatName.toUpperCase()} engellendi!`,
    };
  }

  return {
    allowed: false,
    blockedByAntiCheat: false,
    reason: 'Hile kullanmak için sunucuda sv_cheats 1 olmalıdır.',
  };
}

export function getAllowedWeaponsForMode(
  modeId: GameModeId,
  customMode?: CustomGameMode,
): WeaponId[] {
  if (customMode && customMode.allowedWeapons.length > 0) {
    return customMode.allowedWeapons;
  }
  switch (modeId) {
    case 'only_deagle':
      return ['deagle'];
    case 'only_ak47':
      return ['ak47'];
    case 'only_ssg08':
      return ['ssg08'];
    case 'only_awp':
      return ['awp'];
    case 'only_m4a1':
      return ['m4a1'];
    case 'fun_he_grenade':
      return ['he_grenade'];
    case 'classic':
    case 'fun_bigger_head':
    case 'fun_wallhack':
    default:
      return ['ak47', 'm4a1', 'deagle', 'ssg08', 'awp', 'he_grenade'];
  }
}

export function getEffectiveHeadScale(
  modeId: GameModeId,
  customMode?: CustomGameMode,
): number {
  if (customMode) {
    return Math.max(0.8, Math.min(3.5, customMode.headScale));
  }
  return modeId === 'fun_bigger_head' ? 2.4 : 1.0;
}

export function isWallhackActive(
  modeId: GameModeId,
  settings: ServerSettings,
  customMode?: CustomGameMode,
): boolean {
  if (modeId === 'fun_wallhack') return true;
  if (customMode?.wallhackEnabled) return true;
  return settings.sv_cheats === 1 && settings.cheat_esp;
}

export function calculateDamage(
  weapon: WeaponSpec,
  isHeadshot: boolean,
  distance: number,
  settings: ServerSettings,
): number {
  const falloff = weapon.id === 'awp' || weapon.id === 'ssg08'
    ? 1
    : Math.max(0.55, 1 - Math.max(0, distance - 20) * 0.006);
  const hsMult = isHeadshot
    ? Math.max(weapon.headshotMult, settings.mp_headshot_multiplier)
    : 1;
  return Math.round(weapon.damage * falloff * hsMult);
}

/**
 * Escrow Marketplace Logic
 */
export function startEscrowPurchase(
  listing: MarketListing,
  buyerName: string,
  buyerCredits: number,
): {
  ok: boolean;
  error?: string;
  updatedListing?: MarketListing;
  nextBuyerCredits?: number;
} {
  if (listing.status !== 'satista') {
    return { ok: false, error: 'Bu ilan artık satışta değil.' };
  }
  if (listing.sellerName === buyerName) {
    return { ok: false, error: 'Kendi ilanınızı satın alamazsınız.' };
  }
  if (buyerCredits < listing.price) {
    return { ok: false, error: 'Yetersiz kredi bakiyesi.' };
  }
  return {
    ok: true,
    nextBuyerCredits: buyerCredits - listing.price,
    updatedListing: {
      ...listing,
      status: 'emanette',
      buyerName,
      escrowLockedAmount: listing.price,
    },
  };
}

export function confirmEscrowDelivery(
  listing: MarketListing,
): {
  ok: boolean;
  error?: string;
  updatedListing?: MarketListing;
  payoutToSeller?: number;
} {
  if (listing.status !== 'emanette' || !listing.buyerName) {
    return { ok: false, error: 'İlan emanet durumunda değil.' };
  }
  const payout = listing.escrowLockedAmount ?? listing.price;
  return {
    ok: true,
    payoutToSeller: payout,
    updatedListing: {
      ...listing,
      status: 'tamamlandi',
    },
  };
}

export function cancelEscrowOrder(
  listing: MarketListing,
): {
  ok: boolean;
  error?: string;
  updatedListing?: MarketListing;
  refundToBuyer?: number;
} {
  if (listing.status !== 'emanette') {
    return { ok: false, error: 'Sadece emanetteki işlemler iptal edilebilir.' };
  }
  return {
    ok: true,
    refundToBuyer: listing.escrowLockedAmount ?? listing.price,
    updatedListing: {
      ...listing,
      status: 'satista',
      buyerName: undefined,
      escrowLockedAmount: undefined,
    },
  };
}

export function calculateRatingAverage(ratings: number[]): number {
  if (ratings.length === 0) return 0;
  const sum = ratings.reduce((acc, r) => acc + Math.max(1, Math.min(5, r)), 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export function getBestFeaturedModes(modes: CustomGameMode[], limit = 3): CustomGameMode[] {
  return [...modes]
    .sort((a, b) => {
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return b.plays - a.plays;
    })
    .slice(0, limit);
}

export function updateQuestProgress(
  quests: QuestItem[],
  delta: Partial<Record<QuestItem['metric'], number>>,
): QuestItem[] {
  return quests.map((q) => {
    const inc = delta[q.metric] ?? 0;
    if (inc <= 0) return q;
    return {
      ...q,
      progress: Math.min(q.target, q.progress + inc),
    };
  });
}

export function evaluateAchievements(
  achievements: AchievementBadge[],
  profile: PlayerProfile,
  extra: { customModesCreated: number; guildWarsParticipated: number },
): AchievementBadge[] {
  return achievements.map((ach) => {
    let val = 0;
    switch (ach.metric) {
      case 'kills':
        val = profile.stats.kills;
        break;
      case 'headshots':
        val = profile.stats.headshots;
        break;
      case 'wins':
        val = profile.stats.wins;
        break;
      case 'skins':
        val = profile.ownedSkins.length;
        break;
      case 'customModes':
        val = extra.customModesCreated;
        break;
      case 'guildWars':
        val = extra.guildWarsParticipated;
        break;
    }
    return {
      ...ach,
      unlocked: ach.unlocked || val >= ach.target,
    };
  });
}

export function getWeaponSpec(id: WeaponId): WeaponSpec {
  return WEAPONS[id];
}
