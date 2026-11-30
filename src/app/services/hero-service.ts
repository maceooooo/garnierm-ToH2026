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
import {
  InvalidHeroWeaponChangeError,
  MAX_EQUIPPED_WEAPONS,
  MissingWeaponError,
  WeaponAssociationLimitError,
  getStatsBelowOneForLoadout,
} from '../data/hero-weapon-validation';
import { HeroInterface } from '../data/heroInterface';
import { WeaponInterface } from '../data/weapon-interface';
import { Observable, map } from 'rxjs';
import { MessageService } from './message-service';
import { revealInitialList } from './progressive-list';

function isValidStat(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function hasValidStats(
  stats: Pick<HeroInterface, 'pv' | 'degats' | 'attaque' | 'esquive'>,
): boolean {
  const values = [stats.pv, stats.degats, stats.attaque, stats.esquive];
  return values.every(isValidStat) && values.reduce((total, value) => total + value, 0) <= 40;
}

/** Valide le contenu stocké et utilise l'ID Firestore comme identité du héros. */
function mapHeroDocument(document: DocumentSnapshot): HeroInterface {
  const data = document.data();
  if (
    !data ||
    typeof data['name'] !== 'string' ||
    (data['favori'] !== undefined && typeof data['favori'] !== 'boolean') ||
    !isValidStat(data['pv']) ||
    !isValidStat(data['degats']) ||
    !isValidStat(data['attaque']) ||
    !isValidStat(data['esquive']) ||
    !hasValidStats({
      pv: data['pv'],
      degats: data['degats'],
      attaque: data['attaque'],
      esquive: data['esquive'],
    })
  ) {
    throw new Error(`Le document héros "${document.id}" ne respecte pas le format attendu.`);
  }

  // L'identifiant Firestore est la clé canonique, même si le document contient aussi un champ `id`.
  // Les anciens documents restent lisibles avant migration et deviennent non favoris par défaut.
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

function mapWeaponForHeroUpdate(document: DocumentSnapshot): WeaponInterface {
  const data = document.data();
  const equippedHeroIds = data?.['equippedHeroIds'];
  const bonusAttaque = data?.['bonusAttaque'] ?? 0;
  const bonusEsquive = data?.['bonusEsquive'] ?? 0;
  const bonuses = [data?.['bonusPv'], data?.['bonusDegats'], bonusAttaque, bonusEsquive];
  if (
    !data ||
    typeof data['name'] !== 'string' ||
    !bonuses.every(
      (bonus) => typeof bonus === 'number' && Number.isInteger(bonus) && bonus >= -5 && bonus <= 5,
    ) ||
    bonuses.reduce((total, bonus) => total + (typeof bonus === 'number' ? bonus : 0), 0) !== 0 ||
    (equippedHeroIds !== undefined &&
      (!Array.isArray(equippedHeroIds) ||
        !equippedHeroIds.every((id) => typeof id === 'string' && id.length > 0)))
  ) {
    throw new Error(`Le document arme "${document.id}" ne respecte pas le format attendu.`);
  }

  return {
    id: document.id,
    name: data['name'],
    bonusPv: data['bonusPv'],
    bonusDegats: data['bonusDegats'],
    bonusAttaque,
    bonusEsquive,
    equippedHeroIds: equippedHeroIds === undefined ? [] : equippedHeroIds,
  };
}

function getEquipmentRevision(data: Record<string, unknown> | undefined): number {
  const revision = data?.['equipmentRevision'];
  if (revision === undefined) {
    // Les documents historiques n'ont pas de révision; leur première association part de zéro.
    return 0;
  }
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
    throw new Error('La révision des associations du héros est invalide.');
  }
  return revision;
}

function normalizeWeaponIds(weaponIds: string[]): string[] {
  const uniqueIds = [...new Set(weaponIds)];
  if (uniqueIds.some((id) => !id.trim())) {
    throw new Error('Les identifiants des armes à associer sont invalides.');
  }
  if (uniqueIds.length > MAX_EQUIPPED_WEAPONS) {
    throw new WeaponAssociationLimitError();
  }
  return uniqueIds;
}

@Service()
export class HeroService {
  private firestore = inject(Firestore);
  private messageService = inject(MessageService);

  /**
   * Écoute les héros Firestore et révèle progressivement le premier résultat.
   *
   * @param maxHeroes Nombre maximal de héros à émettre, ou -1 pour tous les héros.
   * @param favoritesOnly Limite les résultats aux héros marqués comme favoris.
   * @returns Un Observable actualisé à chaque changement de la collection.
   * @remarks Les erreurs Firestore et les documents invalides sont émises par l'Observable.
   */
  getHeroes(maxHeroes: number = -1, favoritesOnly = false): Observable<HeroInterface[]> {
    const heroesCollection = collection(this.firestore, 'heroes');
    const heroesQuery = favoritesOnly
      ? query(heroesCollection, where('favori', '==', true))
      : query(heroesCollection, orderBy('name'));

    // Chaque instantané est validé puis limité avant la révélation progressive de la première liste.
    const snapshots = collectionSnapshots(heroesQuery).pipe(
      map((documents) => documents.map(mapHeroDocument)),
      map((heroes) =>
        favoritesOnly
          ? heroes
              .filter((hero) => hero.favori)
              .sort((first, second) => first.name.localeCompare(second.name, 'fr'))
          : heroes,
      ),
      map((heroes) => (maxHeroes === -1 ? heroes : heroes.slice(0, maxHeroes))),
    );

    return revealInitialList(snapshots, 200, () =>
      this.messageService.add('HeroService : héros récupérés avec succès'),
    );
  }

  /**
   * Écoute un document héros par son identifiant Firestore.
   *
   * @param id Identifiant du document Firestore.
   * @returns Un Observable actualisé à chaque changement, avec `undefined` si le document n'existe pas.
   * @remarks Les erreurs Firestore et les documents invalides sont émises par l'Observable.
   */
  getHero(id: string): Observable<HeroInterface | undefined> {
    const heroDocument = doc(this.firestore, 'heroes', id);
    return docSnapshots(heroDocument).pipe(
      map((document) => (document.exists() ? mapHeroDocument(document) : undefined)),
    );
  }

  /**
   * Met à jour le héros et valide ses statistiques contre ses armes équipées si elles changent.
   *
   * @param updatedHero Héros contenant son ID Firestore et les valeurs à enregistrer.
   * @param weaponIdsToEquip Identifiants des armes à associer dans la même transaction que la mise à jour.
   * @returns Une promesse rejetée si les statistiques effectives passent sous 1, si les données sont invalides ou si Firestore refuse la mise à jour.
   */
  async updateHero(updatedHero: HeroInterface, weaponIdsToEquip: string[] = []): Promise<void> {
    if (!updatedHero.name.trim() || !hasValidStats(updatedHero)) {
      return Promise.reject(
        new Error(
          'Le nom doit être renseigné et les 4 caractéristiques totaliser au maximum 40 points.',
        ),
      );
    }
    const requestedWeaponIds = normalizeWeaponIds(weaponIdsToEquip);

    const heroDocument = doc(this.firestore, 'heroes', updatedHero.id);
    const equippedWeaponsQuery = query(
      collection(this.firestore, 'armes'),
      where('equippedHeroIds', 'array-contains', updatedHero.id),
    );
    return runTransaction(this.firestore, async (transaction) => {
      const currentHeroSnapshot = await transaction.get(heroDocument);
      if (!currentHeroSnapshot.exists()) {
        throw new Error('Le héros à modifier est introuvable.');
      }

      const currentHero = mapHeroDocument(currentHeroSnapshot);
      const statsChanged =
        currentHero.pv !== updatedHero.pv ||
        currentHero.degats !== updatedHero.degats ||
        currentHero.attaque !== updatedHero.attaque ||
        currentHero.esquive !== updatedHero.esquive;
      let newlyEquippedWeaponIds: string[] = [];
      if (statsChanged || requestedWeaponIds.length > 0) {
        // Toute association écrit aussi le héros; cette lecture force une nouvelle tentative si l'équipement change en parallèle.
        const equippedWeaponDocuments = await getDocs(equippedWeaponsQuery);
        const equippedDocumentRefs = equippedWeaponDocuments.docs.map((document) => document.ref);
        const requestedWeaponRefs = requestedWeaponIds.map((id) =>
          doc(this.firestore, 'armes', id),
        );
        const documentRefs = [
          ...new Map(
            [...equippedDocumentRefs, ...requestedWeaponRefs].map((reference) => [
              reference.path,
              reference,
            ]),
          ).values(),
        ];
        const weaponSnapshots = await Promise.all(
          documentRefs.map((reference) => transaction.get(reference)),
        );
        const weapons = weaponSnapshots
          .filter((snapshot) => snapshot.exists())
          .map(mapWeaponForHeroUpdate);
        const foundWeaponIds = new Set(weapons.map((weapon) => weapon.id));
        const missingWeaponId = requestedWeaponIds.find((id) => !foundWeaponIds.has(id));
        if (missingWeaponId) {
          throw new MissingWeaponError(missingWeaponId);
        }
        newlyEquippedWeaponIds = requestedWeaponIds.filter(
          (id) =>
            !weapons.find((weapon) => weapon.id === id)?.equippedHeroIds.includes(updatedHero.id),
        );
        const currentlyEquippedCount = weapons.filter((weapon) =>
          weapon.equippedHeroIds.includes(updatedHero.id),
        ).length;
        if (currentlyEquippedCount + newlyEquippedWeaponIds.length > MAX_EQUIPPED_WEAPONS) {
          throw new WeaponAssociationLimitError();
        }
        const invalidStats = getStatsBelowOneForLoadout(updatedHero, weapons, requestedWeaponIds);
        if (invalidStats.length > 0) {
          throw new InvalidHeroWeaponChangeError(invalidStats);
        }
      }

      const updates: Record<string, unknown> = {
        name: updatedHero.name,
        favori: updatedHero.favori,
        pv: updatedHero.pv,
        degats: updatedHero.degats,
        attaque: updatedHero.attaque,
        esquive: updatedHero.esquive,
      };
      if (newlyEquippedWeaponIds.length > 0) {
        updates['equipmentRevision'] = getEquipmentRevision(currentHeroSnapshot.data()) + 1;
      }
      transaction.update(heroDocument, updates);
      for (const weaponId of newlyEquippedWeaponIds) {
        transaction.update(doc(this.firestore, 'armes', weaponId), {
          equippedHeroIds: arrayUnion(updatedHero.id),
        });
      }
    });
  }

  /**
   * Crée un document héros et laisse Firestore générer son identifiant.
   *
   * @param hero Nom, statut favori et compétences du nouveau héros.
   * @param weaponIdsToEquip Identifiants des armes à associer atomiquement pendant la création.
   * @returns L'identifiant Firestore du document créé.
   * @throws Une erreur si le nom ou les compétences sont invalides, ou si Firestore refuse l'écriture.
   */
  async createHero(
    hero: Omit<HeroInterface, 'id'>,
    weaponIdsToEquip: string[] = [],
  ): Promise<string> {
    const name = hero.name.trim();
    if (!name) {
      throw new Error('Le nom du héros est obligatoire.');
    }

    if (!hasValidStats(hero)) {
      throw new Error(
        'Chaque caractéristique doit être au moins à 1 et leur somme ne peut pas dépasser 40.',
      );
    }

    const requestedWeaponIds = normalizeWeaponIds(weaponIdsToEquip);
    if (requestedWeaponIds.length > 0) {
      const heroDocument = doc(collection(this.firestore, 'heroes'));
      const weaponDocuments = requestedWeaponIds.map((id) => doc(this.firestore, 'armes', id));
      await runTransaction(this.firestore, async (transaction) => {
        const weaponSnapshots = await Promise.all(
          weaponDocuments.map((weaponDocument) => transaction.get(weaponDocument)),
        );
        const weapons = weaponSnapshots
          .filter((snapshot) => snapshot.exists())
          .map(mapWeaponForHeroUpdate);
        if (weapons.length !== requestedWeaponIds.length) {
          const foundWeaponIds = new Set(weapons.map((weapon) => weapon.id));
          const missingWeaponId = requestedWeaponIds.find((id) => !foundWeaponIds.has(id));
          if (!missingWeaponId) {
            throw new Error('Impossible de vérifier la liste des armes sélectionnées.');
          }
          throw new MissingWeaponError(missingWeaponId);
        }

        const newHero: HeroInterface = {
          id: heroDocument.id,
          name,
          favori: hero.favori,
          pv: hero.pv,
          degats: hero.degats,
          attaque: hero.attaque,
          esquive: hero.esquive,
        };
        const invalidStats = getStatsBelowOneForLoadout(newHero, weapons, requestedWeaponIds);
        if (invalidStats.length > 0) {
          throw new InvalidHeroWeaponChangeError(invalidStats);
        }

        transaction.set(heroDocument, {
          name,
          favori: hero.favori,
          pv: hero.pv,
          degats: hero.degats,
          attaque: hero.attaque,
          esquive: hero.esquive,
          equipmentRevision: 0,
        });
        for (const weaponId of requestedWeaponIds) {
          transaction.update(doc(this.firestore, 'armes', weaponId), {
            equippedHeroIds: arrayUnion(heroDocument.id),
          });
        }
      });
      return heroDocument.id;
    }

    // addDoc génère un ID unique; les données ne contiennent que les champs métier du héros.
    const document = await addDoc(collection(this.firestore, 'heroes'), {
      name,
      favori: hero.favori,
      pv: hero.pv,
      degats: hero.degats,
      attaque: hero.attaque,
      esquive: hero.esquive,
    });
    return document.id;
  }

  /**
   * Dissocie les armes puis supprime le héros dans la même transaction Firestore.
   *
   * @param id Identifiant Firestore du héros à supprimer.
   * @returns Une promesse résolue après la suppression ou rejetée si les références sont invalides ou Firestore refuse l'opération.
   */
  deleteHero(id: string): Promise<void> {
    const heroDocument = doc(this.firestore, 'heroes', id);
    const equippedWeaponsQuery = query(
      collection(this.firestore, 'armes'),
      where('equippedHeroIds', 'array-contains', id),
    );

    return runTransaction(this.firestore, async (transaction) => {
      const heroSnapshot = await transaction.get(heroDocument);
      if (!heroSnapshot.exists()) {
        throw new Error('Le héros à supprimer est introuvable.');
      }

      // Les associations écrivent le document héros, ce qui empêche une nouvelle arme de se glisser pendant la suppression.
      const equippedWeaponDocuments = await getDocs(equippedWeaponsQuery);
      if (equippedWeaponDocuments.docs.length > MAX_EQUIPPED_WEAPONS) {
        throw new WeaponAssociationLimitError();
      }
      const equippedWeaponSnapshots = await Promise.all(
        equippedWeaponDocuments.docs.map((document) => transaction.get(document.ref)),
      );
      const equippedWeapons = equippedWeaponSnapshots
        .filter((snapshot) => snapshot.exists())
        .map(mapWeaponForHeroUpdate);

      for (const weapon of equippedWeapons) {
        transaction.update(doc(this.firestore, 'armes', weapon.id), {
          equippedHeroIds: arrayRemove(id),
        });
      }
      transaction.delete(heroDocument);
    });
  }
}
