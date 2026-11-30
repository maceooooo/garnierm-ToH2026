import { Service, inject } from '@angular/core';
import {
  DocumentSnapshot,
  Firestore,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  collectionSnapshots,
  doc,
  docSnapshots,
  getDocs,
  orderBy,
  query,
  runTransaction,
  where,
} from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import {
  EquippedWeaponBonusChangeError,
  InvalidHeroWeaponChangeError,
  MAX_EQUIPPED_WEAPONS,
  WeaponAssociationLimitError,
  getStatsBelowOneAfterWeaponChange,
} from '../data/hero-weapon-validation';
import { HeroInterface } from '../data/heroInterface';
import { WeaponInterface } from '../data/weapon-interface';
import { MessageService } from './message-service';
import { revealInitialList } from './progressive-list';

type NewWeapon = Omit<WeaponInterface, 'id' | 'equippedHeroIds'>;

function isValidBonus(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -5 && value <= 5;
}

function isValidBonusOrMissing(value: unknown): value is number | undefined {
  return value === undefined || isValidBonus(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0);
}

export class InvalidWeaponDocumentError extends Error {
  constructor(documentId: string) {
    super(`Le document arme "${documentId}" ne respecte pas le format attendu.`);
    this.name = 'InvalidWeaponDocumentError';
  }
}

export class EquippedWeaponDeletionError extends Error {
  constructor() {
    super('Détachez cette arme de tous les héros avant de la supprimer.');
    this.name = 'EquippedWeaponDeletionError';
  }
}

function mapWeaponDocument(document: DocumentSnapshot): WeaponInterface {
  const data = document.data();
  const equippedHeroIds = data?.['equippedHeroIds'];
  const bonuses = {
    bonusPv: data?.['bonusPv'],
    bonusDegats: data?.['bonusDegats'],
    bonusAttaque: data?.['bonusAttaque'] ?? 0,
    bonusEsquive: data?.['bonusEsquive'] ?? 0,
  };
  if (
    !data ||
    typeof data['name'] !== 'string' ||
    !data['name'].trim() ||
    !isValidBonus(data['bonusPv']) ||
    !isValidBonus(data['bonusDegats']) ||
    !isValidBonusOrMissing(data['bonusAttaque']) ||
    !isValidBonusOrMissing(data['bonusEsquive']) ||
    !isValidWeaponBonuses(bonuses) ||
    (equippedHeroIds !== undefined && !isStringArray(equippedHeroIds))
  ) {
    throw new InvalidWeaponDocumentError(document.id);
  }

  return {
    id: document.id,
    name: data['name'],
    ...bonuses,
    equippedHeroIds: equippedHeroIds === undefined ? [] : equippedHeroIds,
  };
}

@Service()
export class WeaponService {
  private firestore = inject(Firestore);
  private messageService = inject(MessageService);

  /**
   * Écoute la collection d'armes et trie les résultats par nom.
   *
   * @param revealProgressively Révèle l'instantané initial progressivement pour les listes d'armes.
   * @returns Un Observable réactualisé à chaque changement Firestore.
   * @remarks Les erreurs Firestore et les documents invalides sont émises par l'Observable.
   */
  getWeapons(revealProgressively = true): Observable<WeaponInterface[]> {
    const weaponsCollection = collection(this.firestore, 'armes');
    const snapshots = collectionSnapshots(query(weaponsCollection, orderBy('name'))).pipe(
      map((documents) => documents.map(mapWeaponDocument)),
    );

    return revealProgressively
      ? revealInitialList(snapshots, 200, () =>
          this.messageService.add('WeaponService : armes récupérées avec succès'),
        )
      : snapshots;
  }

  /**
   * Écoute une arme par son identifiant Firestore.
   *
   * @param id Identifiant du document à lire.
   * @returns L'arme actualisée ou `undefined` si le document n'existe pas.
   */
  getWeapon(id: string): Observable<WeaponInterface | undefined> {
    const weaponDocument = doc(this.firestore, 'armes', id);
    return docSnapshots(weaponDocument).pipe(
      map((document) => (document.exists() ? mapWeaponDocument(document) : undefined)),
    );
  }

  /**
   * Crée une arme dans la collection `armes`.
   *
   * @param weapon Nom et bonus à enregistrer.
   * @returns L'identifiant Firestore généré pour le document.
   * @throws Une erreur si le nom ou un bonus est invalide, ou si Firestore refuse l'écriture.
   */
  async createWeapon(weapon: NewWeapon): Promise<string> {
    const name = weapon.name.trim();
    if (!name) {
      throw new Error('Le nom de l’arme est obligatoire.');
    }
    if (!this.hasValidBonuses(weapon)) {
      throw new Error(
        'Chaque bonus doit être un entier entre -5 et 5 et la somme des 4 bonus doit être égale à 0.',
      );
    }

    const createdDocument = await addDoc(collection(this.firestore, 'armes'), {
      name,
      bonusPv: weapon.bonusPv,
      bonusDegats: weapon.bonusDegats,
      bonusAttaque: weapon.bonusAttaque,
      bonusEsquive: weapon.bonusEsquive,
      equippedHeroIds: [],
    });
    return createdDocument.id;
  }

  /**
   * Met à jour une arme ; ses bonus restent verrouillés tant qu'elle est équipée.
   *
   * @param weapon Arme contenant son identifiant et les valeurs à enregistrer.
   * @returns Une promesse rejetée si les valeurs sont invalides, si l'arme équipée change de bonus ou si Firestore refuse l'opération.
   */
  updateWeapon(weapon: Omit<WeaponInterface, 'equippedHeroIds'>): Promise<void> {
    if (!weapon.name.trim() || !this.hasValidBonuses(weapon)) {
      return Promise.reject(new Error('Le nom et les bonus de l’arme doivent être valides.'));
    }

    const weaponDocument = doc(this.firestore, 'armes', weapon.id);
    return runTransaction(this.firestore, async (transaction) => {
      const currentSnapshot = await transaction.get(weaponDocument);
      if (!currentSnapshot.exists()) {
        throw new Error('L’arme à modifier est introuvable.');
      }

      const currentWeapon = mapWeaponDocument(currentSnapshot);
      const bonusesChanged =
        currentWeapon.bonusPv !== weapon.bonusPv ||
        currentWeapon.bonusDegats !== weapon.bonusDegats ||
        currentWeapon.bonusAttaque !== weapon.bonusAttaque ||
        currentWeapon.bonusEsquive !== weapon.bonusEsquive;
      if (bonusesChanged && currentWeapon.equippedHeroIds.length > 0) {
        throw new EquippedWeaponBonusChangeError();
      }

      transaction.update(weaponDocument, {
        name: weapon.name.trim(),
        bonusPv: weapon.bonusPv,
        bonusDegats: weapon.bonusDegats,
        bonusAttaque: weapon.bonusAttaque,
        bonusEsquive: weapon.bonusEsquive,
      });
    });
  }

  /**
   * Associe une arme si ses bonus laissent chaque statistique effective du héros au moins à 1.
   *
   * @param weaponId Identifiant Firestore de l'arme.
   * @param heroId Identifiant Firestore du héros équipé.
   * @returns Une promesse rejetée si l'association invalide les statistiques ou si Firestore refuse l'opération.
   */
  associateHero(weaponId: string, heroId: string): Promise<void> {
    if (!weaponId || !heroId) {
      return Promise.reject(new Error('Les identifiants de l’arme et du héros sont obligatoires.'));
    }

    return this.updateHeroWeaponAssociation(weaponId, heroId, true);
  }

  /**
   * Détache un héros si les autres armes équipées laissent chaque statistique au moins à 1.
   *
   * @param weaponId Identifiant Firestore de l'arme.
   * @param heroId Identifiant Firestore du héros à détacher.
   * @returns Une promesse rejetée si la dissociation invalide les statistiques ou si Firestore refuse l'opération.
   */
  disassociateHero(weaponId: string, heroId: string): Promise<void> {
    if (!weaponId || !heroId) {
      return Promise.reject(new Error('Les identifiants de l’arme et du héros sont obligatoires.'));
    }

    return this.updateHeroWeaponAssociation(weaponId, heroId, false);
  }

  /**
   * Supprime une arme si elle n'est équipée d'aucun héros.
   *
   * @param id Identifiant Firestore du document à supprimer.
   * @returns Une promesse rejetée si l'arme est équipée, introuvable ou si Firestore refuse la suppression.
   */
  deleteWeapon(id: string): Promise<void> {
    const weaponDocument = doc(this.firestore, 'armes', id);
    return runTransaction(this.firestore, async (transaction) => {
      const weaponSnapshot = await transaction.get(weaponDocument);
      if (!weaponSnapshot.exists()) {
        throw new Error('L’arme à supprimer est introuvable.');
      }

      const weapon = mapWeaponDocument(weaponSnapshot);
      if (weapon.equippedHeroIds.length > 0) {
        throw new EquippedWeaponDeletionError();
      }
      transaction.delete(weaponDocument);
    });
  }

  private hasValidBonuses(
    weapon: Pick<WeaponInterface, 'bonusPv' | 'bonusDegats' | 'bonusAttaque' | 'bonusEsquive'>,
  ): boolean {
    return isValidWeaponBonuses(weapon);
  }

  private async updateHeroWeaponAssociation(
    weaponId: string,
    heroId: string,
    shouldEquip: boolean,
  ): Promise<void> {
    const weaponsCollection = collection(this.firestore, 'armes');
    const equippedWeaponsQuery = query(
      weaponsCollection,
      where('equippedHeroIds', 'array-contains', heroId),
    );
    const heroDocument = doc(this.firestore, 'heroes', heroId);
    const targetWeaponDocument = doc(this.firestore, 'armes', weaponId);

    return runTransaction(this.firestore, async (transaction) => {
      const heroSnapshot = await transaction.get(heroDocument);

      if (!heroSnapshot.exists()) {
        throw new Error('Le héros à modifier est introuvable.');
      }

      const hero = mapHeroForEquipment(heroSnapshot);
      const equippedWeaponDocuments = await getDocs(equippedWeaponsQuery);
      const equippedWeaponSnapshots = await Promise.all(
        equippedWeaponDocuments.docs.map((document) => transaction.get(document.ref)),
      );
      let weapons = equippedWeaponSnapshots
        .filter((snapshot) => snapshot.exists())
        .map(mapWeaponDocument);
      let targetWeapon = weapons.find((weapon) => weapon.id === weaponId);
      if (!targetWeapon) {
        const targetSnapshot = await transaction.get(targetWeaponDocument);
        targetWeapon = targetSnapshot.exists() ? mapWeaponDocument(targetSnapshot) : undefined;
        if (targetWeapon) {
          weapons = [...weapons, targetWeapon];
        }
      }

      if (!targetWeapon) {
        throw new Error('L’arme à modifier est introuvable.');
      }

      const isCurrentlyEquipped = targetWeapon.equippedHeroIds.includes(heroId);
      if (isCurrentlyEquipped === shouldEquip) {
        return;
      }
      if (
        shouldEquip &&
        weapons.filter((weapon) => weapon.equippedHeroIds.includes(heroId)).length >=
          MAX_EQUIPPED_WEAPONS
      ) {
        throw new WeaponAssociationLimitError();
      }

      const invalidStats = getStatsBelowOneAfterWeaponChange(hero, weapons, weaponId, shouldEquip);
      if (invalidStats.length > 0) {
        throw new InvalidHeroWeaponChangeError(invalidStats);
      }

      const equipmentRevision = heroSnapshot.data()?.['equipmentRevision'];
      if (
        equipmentRevision !== undefined &&
        (typeof equipmentRevision !== 'number' ||
          !Number.isInteger(equipmentRevision) ||
          equipmentRevision < 0)
      ) {
        throw new Error('La révision des associations du héros est invalide.');
      }
      // Ce champ interne sérialise les requêtes d'équipement avec les sauvegardes de statistiques du héros.
      transaction.update(heroDocument, {
        equipmentRevision: (equipmentRevision ?? 0) + 1,
      });
      transaction.update(targetWeaponDocument, {
        equippedHeroIds: shouldEquip ? arrayUnion(heroId) : arrayRemove(heroId),
      });
    });
  }
}

function mapHeroForEquipment(document: DocumentSnapshot): HeroInterface {
  const data = document.data();
  const stats = [data?.['pv'], data?.['degats'], data?.['attaque'], data?.['esquive']];
  if (
    !data ||
    typeof data['name'] !== 'string' ||
    !stats.every((stat) => typeof stat === 'number' && Number.isInteger(stat) && stat >= 1) ||
    stats.reduce((total, stat) => total + (typeof stat === 'number' ? stat : 0), 0) > 40
  ) {
    throw new Error(`Le document héros "${document.id}" ne respecte pas le format attendu.`);
  }

  return {
    id: document.id,
    name: data['name'],
    favori: typeof data['favori'] === 'boolean' ? data['favori'] : false,
    pv: data['pv'],
    degats: data['degats'],
    attaque: data['attaque'],
    esquive: data['esquive'],
  };
}

function isValidWeaponBonuses(
  weapon: Pick<WeaponInterface, 'bonusPv' | 'bonusDegats' | 'bonusAttaque' | 'bonusEsquive'>,
): boolean {
  const bonuses = [weapon.bonusPv, weapon.bonusDegats, weapon.bonusAttaque, weapon.bonusEsquive];
  return bonuses.every(isValidBonus) && bonuses.reduce((total, bonus) => total + bonus, 0) === 0;
}
