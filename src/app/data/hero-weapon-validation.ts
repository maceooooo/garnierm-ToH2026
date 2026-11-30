import { HeroInterface } from './heroInterface';
import { WeaponInterface } from './weapon-interface';

export type HeroStatKey = 'pv' | 'degats' | 'attaque' | 'esquive';
export type HeroStatDetails = Record<HeroStatKey, { total: number; breakdown: string }>;
export const MAX_EQUIPPED_WEAPONS = 499;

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

export class WeaponAssociationLimitError extends Error {
  constructor() {
    super(
      `Un héros ne peut pas être associé à plus de ${MAX_EQUIPPED_WEAPONS} armes afin de permettre les mises à jour atomiques Firestore.`,
    );
    this.name = 'WeaponAssociationLimitError';
  }
}

export class MissingWeaponError extends Error {
  constructor(weaponId: string) {
    super(`L’arme "${weaponId}" à associer est introuvable.`);
    this.name = 'MissingWeaponError';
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

/**
 * Calcule les totaux et leur détail de base et bonus pour les fiches héros.
 * @param hero Héros dont les caractéristiques de base servent de référence.
 * @param equippedWeapons Armes déjà filtrées pour ce héros.
 * @returns Les valeurs totales et la présentation détaillée de chaque caractéristique.
 */
export function getEffectiveHeroStatDetails(
  hero: HeroInterface,
  equippedWeapons: WeaponInterface[],
): HeroStatDetails {
  const totals = getEffectiveHeroStats(hero, equippedWeapons);
  const bonuses: Record<HeroStatKey, number[]> = {
    pv: equippedWeapons.map((weapon) => weapon.bonusPv),
    degats: equippedWeapons.map((weapon) => weapon.bonusDegats),
    attaque: equippedWeapons.map((weapon) => weapon.bonusAttaque),
    esquive: equippedWeapons.map((weapon) => weapon.bonusEsquive),
  };

  return {
    pv: getStatDetails(hero.pv, totals.pv, bonuses.pv),
    degats: getStatDetails(hero.degats, totals.degats, bonuses.degats),
    attaque: getStatDetails(hero.attaque, totals.attaque, bonuses.attaque),
    esquive: getStatDetails(hero.esquive, totals.esquive, bonuses.esquive),
  };
}

function getStatDetails(base: number, total: number, bonuses: number[]) {
  const breakdown = bonuses
    .filter((bonus) => bonus !== 0)
    .map((bonus) => `${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}`)
    .join(' ');

  return {
    total,
    breakdown: breakdown ? `${base} ${breakdown}` : `${base}`,
  };
}

/**
 * Vérifie les totaux d'un héros après ajout des armes provisoirement sélectionnées.
 * @param hero Héros et caractéristiques en cours de validation.
 * @param weapons Armes chargées, équipées ou disponibles.
 * @param additionalWeaponIds Identifiants des armes à ajouter au calcul.
 * @returns Les caractéristiques dont le total effectif serait inférieur à 1.
 */
export function getStatsBelowOneForLoadout(
  hero: HeroInterface,
  weapons: WeaponInterface[],
  additionalWeaponIds: string[] = [],
): HeroStatKey[] {
  const additionalIds = new Set(additionalWeaponIds);
  const equippedWeapons = weapons.filter(
    (weapon) => weapon.equippedHeroIds.includes(hero.id) || additionalIds.has(weapon.id),
  );
  const totals = getEffectiveHeroStats(hero, equippedWeapons);
  return (Object.keys(totals) as HeroStatKey[]).filter((stat) => totals[stat] < 1);
}

/**
 * Vérifie les totaux après association ou dissociation d'une arme.
 * @param hero Héros dont les statistiques effectives doivent rester valides.
 * @param weapons Armes chargées pour ce héros et l'arme concernée.
 * @param changedWeaponId Identifiant de l'arme modifiée, ou `null` si aucune.
 * @param shouldEquip `true` pour simuler l'association, `false` pour la dissociation.
 * @returns Les caractéristiques qui passeraient sous 1.
 */
export function getStatsBelowOneAfterWeaponChange(
  hero: HeroInterface,
  weapons: WeaponInterface[],
  changedWeaponId: string | null,
  shouldEquip: boolean,
): HeroStatKey[] {
  const additionalWeaponIds = changedWeaponId && shouldEquip ? [changedWeaponId] : [];
  const weaponsAfterChange = weapons.map((weapon) =>
    weapon.id === changedWeaponId && !shouldEquip
      ? { ...weapon, equippedHeroIds: weapon.equippedHeroIds.filter((id) => id !== hero.id) }
      : weapon,
  );
  return getStatsBelowOneForLoadout(hero, weaponsAfterChange, additionalWeaponIds);
}

export function getWeaponChangeErrorMessage(invalidStats: HeroStatKey[]): string {
  const labels = invalidStats.map((stat) => heroStatLabels[stat]);
  const stats =
    labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(', ')} et ${labels.at(-1)}`;
  return `Cette opération ferait passer ${stats} sous 1 pour ce héros.`;
}
