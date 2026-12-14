import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import { InvalidWeaponDocumentError, WeaponService } from '../../services/weapon-service';
import { WeaponsComponent } from './weapons-component';

describe('WeaponsComponent', () => {
  let fixture: ComponentFixture<WeaponsComponent>;
  let getWeapons: ReturnType<typeof vi.fn>;
  let addMessage: ReturnType<typeof vi.fn>;
  let associateHero: ReturnType<typeof vi.fn>;
  const weapon: WeaponInterface = {
    id: 'weapon-a1',
    name: 'Épée',
    bonusPv: 0,
    bonusDegats: 2,
    bonusAttaque: -1,
    bonusEsquive: -1,
    equippedHeroIds: [],
  };

  beforeEach(async () => {
    getWeapons = vi.fn(() => of([weapon]));
    addMessage = vi.fn();
    associateHero = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [WeaponsComponent],
      providers: [
        provideRouter([]),
        { provide: WeaponService, useValue: { getWeapons, associateHero } },
        {
          provide: HeroService,
          useValue: {
            getHeroes: () =>
              of([
                {
                  id: 'hero-a1',
                  name: 'Archer',
                  favori: true,
                  pv: 10,
                  degats: 10,
                  attaque: 10,
                  esquive: 10,
                },
              ]),
          },
        },
        { provide: MessageService, useValue: { add: addMessage } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(WeaponsComponent);
    await fixture.whenStable();
  });

  it('should link each weapon to its detail and edit routes', () => {
    fixture.detectChanges();

    const list = fixture.nativeElement.querySelector('.entity-list') as HTMLElement;
    const viewLink = fixture.nativeElement.querySelector('.weapon-view-link') as HTMLAnchorElement;
    const editLink = fixture.nativeElement.querySelector('.weapon-edit-link') as HTMLAnchorElement;
    const createLink = fixture.nativeElement.querySelector(
      '.create-weapon-button',
    ) as HTMLAnchorElement;

    expect(viewLink.textContent).toContain('Épée');
    const weaponName = viewLink.querySelector('.weapon-name') as HTMLElement;
    expect(weaponName.classList.contains('weapon-name')).toBe(true);
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('.weapon-list-stat') as NodeListOf<HTMLElement>,
        (stat) => stat.textContent?.trim(),
      ),
    ).toEqual(['0', '+2', '-1', '-1']);
    expect(fixture.nativeElement.querySelectorAll('app-stat-icon svg')).toHaveLength(4);
    expect(list).not.toBeNull();
    expect(viewLink.classList.contains('entity-view-link')).toBe(true);
    expect(editLink.classList.contains('entity-edit-link')).toBe(true);
    expect(getComputedStyle(list.querySelector('li') as HTMLElement).columnGap).toBe('16px');
    expect(fixture.nativeElement.querySelector('.hero-favorite')).toBeNull();
    expect(viewLink.getAttribute('href')).toBe('/weapons/weapon-a1');
    expect(editLink.getAttribute('href')).toBe('/weapons/weapon-a1/edit');
    expect(editLink.getAttribute('aria-label')).toBe('Modifier Épée');
    expect(createLink.getAttribute('href')).toBe('/weapons/new');
  });

  it('should sort weapons by name by default and by bonus in either direction', () => {
    const aegis: WeaponInterface = {
      ...weapon,
      id: 'weapon-b2',
      name: 'Aegis',
      bonusPv: 3,
      bonusDegats: -3,
    };
    const dagger: WeaponInterface = {
      ...weapon,
      id: 'weapon-c3',
      name: 'Dague',
      bonusPv: -2,
      bonusDegats: 2,
    };
    fixture.componentInstance.weapons.set([weapon, dagger, aegis]);
    fixture.detectChanges();

    const getDisplayedWeaponNames = (): string[] =>
      Array.from(
        fixture.nativeElement.querySelectorAll('.weapon-name') as NodeListOf<HTMLElement>,
        (element) => element.textContent?.trim() ?? '',
      );
    expect(getDisplayedWeaponNames()).toEqual(['Aegis', 'Dague', 'Épée']);

    (fixture.nativeElement.querySelector('.list-sort-menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('[data-sort-key="bonusPv"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(getDisplayedWeaponNames()).toEqual(['Dague', 'Épée', 'Aegis']);
    expect(fixture.componentInstance.sortLabel()).toBe('Bonus de PV');

    (fixture.nativeElement.querySelector('.list-sort-direction') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(getDisplayedWeaponNames()).toEqual(['Aegis', 'Épée', 'Dague']);
  });

  it('should filter weapons by name without changing the source list', () => {
    const secondWeapon: WeaponInterface = {
      ...weapon,
      id: 'weapon-b2',
      name: 'Dague',
    };
    fixture.componentInstance.weapons.set([weapon, secondWeapon]);
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '#weapon-list-search',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    searchInput.value = 'ÉPÉ';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.weapon-view-link')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.weapon-view-link')?.textContent).toContain('Épée');
    expect(fixture.componentInstance.weapons()).toHaveLength(2);
  });

  it('should open the hero selection dialog from the weapon list', () => {
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.weapon-associate-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Associer l’arme à un héros');
    expect(fixture.nativeElement.querySelector('.association-hero')?.textContent).toContain(
      'Archer',
    );
  });

  it('should replace the list with an empty state after a successful empty response', () => {
    getWeapons.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(WeaponsComponent);
    emptyFixture.detectChanges();

    const message = emptyFixture.nativeElement.querySelector('.empty-list-message') as HTMLElement;
    expect(message.textContent).toContain('Aucune arme');
    expect(message.getAttribute('role')).toBe('status');
    expect(emptyFixture.nativeElement.querySelector('.entity-list')).toBeNull();
  });

  it('should not show an empty state while the weapons are loading', () => {
    const weapons = new Subject<WeaponInterface[]>();
    getWeapons.mockReturnValueOnce(weapons);
    const loadingFixture = TestBed.createComponent(WeaponsComponent);
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();

    weapons.next([]);
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).not.toBeNull();
    expect(loadingFixture.nativeElement.querySelector('.entity-list')).toBeNull();
  });

  it('should explain when Firestore denies reading the armes collection', async () => {
    getWeapons.mockReturnValueOnce(throwError(() => ({ code: 'permission-denied' })));
    const errorFixture = TestBed.createComponent(WeaponsComponent);
    await errorFixture.whenStable();
    errorFixture.detectChanges();

    const errorMessage = errorFixture.nativeElement.querySelector(
      '.weapon-load-error',
    ) as HTMLElement;
    expect(errorMessage.textContent).toContain('Lecture de la collection « armes » refusée');
    expect(errorMessage.textContent).toContain('règles de lecture');
    expect(errorFixture.componentInstance.weapons()).toEqual([]);
    expect(addMessage).toHaveBeenCalledWith(errorMessage.textContent);
    expect(errorFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();
  });

  it('should identify the expected fields when a weapon document is invalid', async () => {
    getWeapons.mockReturnValueOnce(throwError(() => new InvalidWeaponDocumentError('weapon-bad1')));
    const errorFixture = TestBed.createComponent(WeaponsComponent);
    await errorFixture.whenStable();
    errorFixture.detectChanges();

    const errorMessage = errorFixture.nativeElement.querySelector(
      '.weapon-load-error',
    ) as HTMLElement;
    expect(errorMessage.textContent).toContain('weapon-bad1');
    expect(errorMessage.textContent).toContain(
      'bonusPv, bonusDegats, bonusAttaque et bonusEsquive (entiers de -5 à 5, somme égale à 0)',
    );
    expect(errorFixture.componentInstance.weapons()).toEqual([]);
  });
});
