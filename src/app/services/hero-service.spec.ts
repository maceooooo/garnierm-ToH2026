import { TestBed } from '@angular/core/testing';
import { Firestore } from '@angular/fire/firestore';
import { afterEach, vi } from 'vitest';
import { firstValueFrom, of } from 'rxjs';
import { HeroInterface } from '../data/heroInterface';
import { HeroService } from './hero-service';
import { MessageService } from './message-service';

const {
  addDocMock,
  arrayRemoveMock,
  arrayUnionMock,
  collectionSnapshotsMock,
  deleteDocMock,
  docMock,
  docSnapshotsMock,
  getDocsMock,
  runTransactionMock,
  transactionGetMock,
  transactionDeleteMock,
  transactionSetMock,
  transactionUpdateMock,
} = vi.hoisted(() => ({
  addDocMock: vi.fn(),
  arrayRemoveMock: vi.fn((value: string) => ({ arrayRemove: value })),
  arrayUnionMock: vi.fn((value: string) => ({ arrayUnion: value })),
  collectionSnapshotsMock: vi.fn(),
  deleteDocMock: vi.fn(),
  docMock: vi.fn(),
  docSnapshotsMock: vi.fn(),
  getDocsMock: vi.fn(),
  runTransactionMock: vi.fn(),
  transactionGetMock: vi.fn(),
  transactionDeleteMock: vi.fn(),
  transactionSetMock: vi.fn(),
  transactionUpdateMock: vi.fn(),
}));

vi.mock('@angular/fire/firestore', () => ({
  Firestore: class Firestore {},
  addDoc: addDocMock,
  arrayRemove: arrayRemoveMock,
  arrayUnion: arrayUnionMock,
  collection: vi.fn(() => ({})),
  collectionSnapshots: collectionSnapshotsMock,
  deleteDoc: deleteDocMock,
  doc: docMock,
  docSnapshots: docSnapshotsMock,
  getDocs: getDocsMock,
  orderBy: vi.fn(() => ({})),
  query: vi.fn(() => ({})),
  runTransaction: runTransactionMock,
  where: vi.fn(() => ({})),
}));

// Ces tests vérifient le flux Firestore, l'identifiant de document et la persistance des modifications.
describe('HeroService', () => {
  let service: HeroService;
  let equippedWeaponDocuments: Array<{
    id: string;
    ref: { id: string; path: string };
    data: () => Record<string, unknown>;
  }>;
  const mockHeroes: HeroInterface[] = [
    { id: 'hero-a1', name: 'Hero A', favori: true, pv: 10, degats: 10, attaque: 10, esquive: 10 },
    { id: 'hero-b2', name: 'Hero B', favori: false, pv: 10, degats: 10, attaque: 10, esquive: 10 },
  ];

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    equippedWeaponDocuments = [];
    docMock.mockImplementation((...args: unknown[]) => ({
      id: args.length === 1 ? 'hero-new1' : String(args[2]),
      path: args.length === 1 ? 'heroes/hero-new1' : `${String(args[1])}/${String(args[2])}`,
    }));
    getDocsMock.mockImplementation(async () => ({ docs: equippedWeaponDocuments }));
    transactionGetMock.mockImplementation(async (reference: { id?: string; path?: string }) => {
      if (reference.path?.startsWith('armes/')) {
        const document = equippedWeaponDocuments.find(
          (candidate) => candidate.ref.path === reference.path,
        );
        return {
          id: document?.id,
          exists: () => document !== undefined,
          data: () => document?.data(),
        };
      }

      const hero = mockHeroes.find((candidate) => candidate.id === reference.id);
      return {
        id: reference.id,
        exists: () => hero !== undefined,
        data: () => hero,
      };
    });
    runTransactionMock.mockImplementation(
      async (_firestore: unknown, callback: (transaction: unknown) => Promise<void>) =>
        callback({
          delete: transactionDeleteMock,
          get: transactionGetMock,
          set: transactionSetMock,
          update: transactionUpdateMock,
        }),
    );
    collectionSnapshotsMock.mockReturnValue(
      of(
        mockHeroes.map((hero) => ({
          data: () => ({
            name: hero.name,
            favori: hero.favori,
            pv: hero.pv,
            degats: hero.degats,
            attaque: hero.attaque,
            esquive: hero.esquive,
          }),
          id: hero.id,
        })),
      ),
    );
    docSnapshotsMock.mockReturnValue(
      of({
        data: () => ({
          name: mockHeroes[0].name,
          favori: mockHeroes[0].favori,
          pv: mockHeroes[0].pv,
          degats: mockHeroes[0].degats,
          attaque: mockHeroes[0].attaque,
          esquive: mockHeroes[0].esquive,
        }),
        exists: () => true,
        id: mockHeroes[0].id,
      }),
    );
    addDocMock.mockResolvedValue({ id: 'hero-new1' });
    deleteDocMock.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: Firestore, useValue: {} }],
    });
    service = TestBed.inject(HeroService);
  });

  it('should load a hero by its Firebase document id', async () => {
    await expect(firstValueFrom(service.getHero('hero-a1'))).resolves.toEqual(mockHeroes[0]);
  });

  it('should return undefined when the requested document does not exist', async () => {
    docSnapshotsMock.mockReturnValueOnce(of({ exists: () => false, id: 'missing-document' }));

    await expect(firstValueFrom(service.getHero('missing-document'))).resolves.toBeUndefined();
  });

  it('should update the document fields without overwriting its id', async () => {
    const updatedHero = { ...mockHeroes[0], name: 'Hero modifié', favori: false };

    await service.updateHero(updatedHero);

    expect(transactionUpdateMock).toHaveBeenCalledWith(expect.anything(), {
      name: 'Hero modifié',
      favori: false,
      pv: 10,
      degats: 10,
      attaque: 10,
      esquive: 10,
    });
  });

  it('should skip weapon lookups when only the hero name or favorite state changes', async () => {
    await service.updateHero({ ...mockHeroes[0], name: 'Nom modifié', favori: false });

    expect(getDocsMock).not.toHaveBeenCalled();
    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ name: 'Nom modifié', favori: false }),
    );
  });

  it('should reject statistics below one before updating Firestore', async () => {
    transactionUpdateMock.mockClear();

    await expect(service.updateHero({ ...mockHeroes[0], esquive: 0 })).rejects.toThrow(
      'Le nom doit être renseigné et les 4 caractéristiques totaliser au maximum 40 points.',
    );

    expect(transactionUpdateMock).not.toHaveBeenCalled();
  });

  it('should reject a total allocation above 40 before updating Firestore', async () => {
    await expect(service.updateHero({ ...mockHeroes[0], pv: 11 })).rejects.toThrow(
      'Le nom doit être renseigné et les 4 caractéristiques totaliser au maximum 40 points.',
    );
    expect(transactionUpdateMock).not.toHaveBeenCalled();
  });

  it('should reject hero stats that would fall below one with equipped weapons', async () => {
    equippedWeaponDocuments = [
      {
        id: 'weapon-a1',
        ref: { id: 'weapon-a1', path: 'armes/weapon-a1' },
        data: () => ({
          name: 'Épée',
          bonusPv: -1,
          bonusDegats: 1,
          bonusAttaque: 0,
          bonusEsquive: 0,
          equippedHeroIds: ['hero-a1'],
        }),
      },
    ];

    await expect(
      service.updateHero({ ...mockHeroes[0], pv: 1, degats: 10, attaque: 10, esquive: 10 }),
    ).rejects.toThrow('Cette opération ferait passer PV sous 1 pour ce héros.');
    expect(transactionUpdateMock).not.toHaveBeenCalled();
  });

  it('should allow a hero update when equipped weapons keep all stats at one or above', async () => {
    equippedWeaponDocuments = [
      {
        id: 'weapon-a1',
        ref: { id: 'weapon-a1', path: 'armes/weapon-a1' },
        data: () => ({
          name: 'Épée',
          bonusPv: -1,
          bonusDegats: 1,
          bonusAttaque: 0,
          bonusEsquive: 0,
          equippedHeroIds: ['hero-a1'],
        }),
      },
    ];

    await service.updateHero({ ...mockHeroes[0], pv: 2, degats: 9, attaque: 10, esquive: 10 });

    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'heroes/hero-a1' }),
      expect.objectContaining({ pv: 2, degats: 9 }),
    );
  });

  it('should create a hero with a generated Firebase id and trimmed name', async () => {
    await expect(
      service.createHero({
        name: '  Nouveau héros  ',
        favori: true,
        pv: 15,
        degats: 10,
        attaque: 10,
        esquive: 5,
      }),
    ).resolves.toBe('hero-new1');

    expect(addDocMock).toHaveBeenCalledWith(expect.anything(), {
      name: 'Nouveau héros',
      favori: true,
      pv: 15,
      degats: 10,
      attaque: 10,
      esquive: 5,
    });
  });

  it('should create a hero and associate selected weapons in one transaction', async () => {
    equippedWeaponDocuments = [
      {
        id: 'weapon-a1',
        ref: { id: 'weapon-a1', path: 'armes/weapon-a1' },
        data: () => ({
          name: 'Épée',
          bonusPv: 1,
          bonusDegats: -1,
          bonusAttaque: 0,
          bonusEsquive: 0,
        }),
      },
    ];

    await expect(
      service.createHero(
        {
          name: 'Héros équipé',
          favori: false,
          pv: 10,
          degats: 10,
          attaque: 10,
          esquive: 10,
        },
        ['weapon-a1'],
      ),
    ).resolves.toBe('hero-new1');

    expect(transactionSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'heroes/hero-new1' }),
      expect.objectContaining({ name: 'Héros équipé', equipmentRevision: 0 }),
    );
    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'armes/weapon-a1' }),
      { equippedHeroIds: { arrayUnion: 'hero-new1' } },
    );
    expect(addDocMock).not.toHaveBeenCalled();
  });

  it('should update hero stats and selected weapon associations atomically', async () => {
    equippedWeaponDocuments = [
      {
        id: 'weapon-a1',
        ref: { id: 'weapon-a1', path: 'armes/weapon-a1' },
        data: () => ({
          name: 'Épée',
          bonusPv: 1,
          bonusDegats: -1,
          bonusAttaque: 0,
          bonusEsquive: 0,
          equippedHeroIds: [],
        }),
      },
    ];

    await service.updateHero({ ...mockHeroes[0], pv: 11, degats: 9 }, ['weapon-a1']);

    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'heroes/hero-a1' }),
      expect.objectContaining({ pv: 11, degats: 9, equipmentRevision: 1 }),
    );
    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'armes/weapon-a1' }),
      { equippedHeroIds: { arrayUnion: 'hero-a1' } },
    );
  });

  it('should allow a valid allocation below 40 points', async () => {
    await expect(
      service.createHero({
        name: 'Héros équilibré',
        favori: false,
        pv: 1,
        degats: 1,
        attaque: 1,
        esquive: 1,
      }),
    ).resolves.toBe('hero-new1');
  });

  it('should reject a hero with an empty name without writing to Firestore', async () => {
    await expect(
      service.createHero({
        name: '   ',
        favori: true,
        pv: 10,
        degats: 10,
        attaque: 10,
        esquive: 10,
      }),
    ).rejects.toThrow('Le nom du héros est obligatoire.');
    expect(addDocMock).not.toHaveBeenCalled();
  });

  it('should reject a total allocation above 40 without writing to Firestore', async () => {
    await expect(
      service.createHero({
        name: 'Héros invalide',
        favori: false,
        pv: 11,
        degats: 10,
        attaque: 10,
        esquive: 10,
      }),
    ).rejects.toThrow(
      'Chaque caractéristique doit être au moins à 1 et leur somme ne peut pas dépasser 40.',
    );
    expect(addDocMock).not.toHaveBeenCalled();
  });

  it('should delete the hero document by its Firebase id', async () => {
    await service.deleteHero('hero-a1');

    expect(transactionDeleteMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'heroes/hero-a1' }),
    );
    expect(deleteDocMock).not.toHaveBeenCalled();
  });

  it('should detach all equipped weapons in the same transaction before deleting a hero', async () => {
    equippedWeaponDocuments = [
      {
        id: 'weapon-a1',
        ref: { id: 'weapon-a1', path: 'armes/weapon-a1' },
        data: () => ({
          name: 'Épée',
          bonusPv: 1,
          bonusDegats: -1,
          bonusAttaque: 0,
          bonusEsquive: 0,
          equippedHeroIds: ['hero-a1', 'hero-b2'],
        }),
      },
    ];

    await service.deleteHero('hero-a1');

    expect(transactionUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'armes/weapon-a1' }),
      { equippedHeroIds: { arrayRemove: 'hero-a1' } },
    );
    expect(transactionDeleteMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'heroes/hero-a1' }),
    );
  });

  it('should emit heroes progressively every 200 ms on the initial snapshot', () => {
    vi.useFakeTimers();
    const receivedHeroIds: string[][] = [];

    service.getHeroes(2).subscribe((heroes) => {
      receivedHeroIds.push(heroes.map((hero) => hero.id));
    });

    vi.advanceTimersByTime(0);
    expect(receivedHeroIds).toEqual([['hero-a1']]);

    vi.advanceTimersByTime(199);
    expect(receivedHeroIds).toEqual([['hero-a1']]);

    vi.advanceTimersByTime(1);
    expect(receivedHeroIds).toEqual([['hero-a1'], ['hero-a1', 'hero-b2']]);
    expect(TestBed.inject(MessageService).messages()).toEqual([
      'HeroService : héros récupérés avec succès',
    ]);
  });

  it('should only return favorite heroes for the dashboard', async () => {
    const received = await firstValueFrom(service.getHeroes(-1, true));

    expect(received).toEqual([mockHeroes[0]]);
  });

  it('should treat documents without a favorite field as non-favorites', async () => {
    collectionSnapshotsMock.mockReturnValueOnce(
      of([
        {
          data: () => ({
            name: 'Legacy Hero',
            actif: true,
            pv: 10,
            degats: 10,
            attaque: 10,
            esquive: 10,
          }),
          id: 'legacy-id',
        },
      ]),
    );

    const received = await firstValueFrom(service.getHeroes());

    expect(received).toEqual([
      {
        id: 'legacy-id',
        name: 'Legacy Hero',
        favori: false,
        pv: 10,
        degats: 10,
        attaque: 10,
        esquive: 10,
      },
    ]);
  });

  it('should reject documents with invalid skill values', async () => {
    collectionSnapshotsMock.mockReturnValueOnce(
      of([
        {
          data: () => ({ name: 'Héros invalide', pv: 0, degats: 10, attaque: 10, esquive: 10 }),
          id: 'invalid-id',
        },
      ]),
    );

    await expect(firstValueFrom(service.getHeroes())).rejects.toThrow(
      'Le document héros "invalid-id" ne respecte pas le format attendu.',
    );
  });
});
