import { HeroInterface } from './heroInterface';
import { WeaponInterface } from './weapon-interface';

export type HeroStatKey = 'pv' | 'degats' | 'attaque' | 'esquive';

export class InvalidHeroWeaponChangeError extends Error {
  readonly invalidStats: HeroStatKey[];

  constructor(invalidStats: HeroStatKey[]) {
    super(getWeaponChangeErrorMessage(invalidStats));
    this.name = 'InvalidHeroWeaponChangeError';
    this.invalidStats = invalidStats;
  }
}

export class EquippedWeaponBonusChangeError extends Error {
  constructor() {
    super('Détachez cette arme de tous les héros avant de modifier ses bonus.');
    this.name = 'EquippedWeaponBonusChangeError';
  }
}

const heroStatLabels: Record<HeroStatKey, string> = {
  pv: 'PV',
  degats: 'dégâts',
  attaque: 'attaque',
  esquive: 'esquive',
};

/**
 * Calcule les totaux d'un héros à partir des armes qui lui sont équipées.
 * @param hero Héros dont les caractéristiques de base servent de référence.
 * @param equippedWeapons Armes déjà filtrées pour ce héros.
 * @returns Les quatre caractéristiques effectives, bonus et malus inclus.
 */
export function getEffectiveHeroStats(
  hero: HeroInterface,
  equippedWeapons: WeaponInterface[],
): Record<HeroStatKey, number> {
  return equippedWeapons.reduce(
    (totals, weapon) => ({
      pv: totals.pv + weapon.bonusPv,
      degats: totals.degats + weapon.bonusDegats,
      attaque: totals.attaque + weapon.bonusAttaque,
      esquive: totals.esquive + weapon.bonusEsquive,
    }),
    {
      pv: hero.pv,
      degats: hero.degats,
      attaque: hero.attaque,
      esquive: hero.esquive,
    },
  );
}

export function getStatsBelowOneAfterWeaponChange(
  hero: HeroInterface,
  weapons: WeaponInterface[],
  changedWeaponId: string | null,
  shouldEquip: boolean,
): HeroStatKey[] {
  const equippedWeapons = weapons.filter((weapon) => {
    const isEquipped = weapon.equippedHeroIds.includes(hero.id);
    return weapon.id === changedWeaponId ? shouldEquip : isEquipped;
  });
  const totals = getEffectiveHeroStats(hero, equippedWeapons);
  return (Object.keys(totals) as HeroStatKey[]).filter((stat) => totals[stat] < 1);
}

export function getWeaponChangeErrorMessage(invalidStats: HeroStatKey[]): string {
  const labels = invalidStats.map((stat) => heroStatLabels[stat]);
  const stats =
    labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(', ')} et ${labels.at(-1)}`;
  return `Cette opération ferait passer ${stats} sous 1 pour ce héros.`;
}
