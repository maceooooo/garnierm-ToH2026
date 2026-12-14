import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import { WeaponService } from '../../services/weapon-service';
import { HeroesComponent } from './heroes-component';

// Vérifie que la page de liste peut être instanciée avec ses dépendances de routage.
describe('HeroesComponent', () => {
  let component: HeroesComponent;
  let fixture: ComponentFixture<HeroesComponent>;
  let getHeroes: ReturnType<typeof vi.fn>;
  let getWeapons: ReturnType<typeof vi.fn>;
  let addMessage: ReturnType<typeof vi.fn>;
  const hero: HeroInterface = {
    id: 'hero-a1',
    name: 'Hero A',
    favori: true,
    pv: 10,
    degats: 10,
    attaque: 10,
    esquive: 10,
  };

  beforeEach(async () => {
    getHeroes = vi.fn(() => of([hero]));
    getWeapons = vi.fn(() => of([]));
    addMessage = vi.fn();
    await TestBed.configureTestingModule({
      imports: [HeroesComponent],
      providers: [
        provideRouter([]),
        { provide: HeroService, useValue: { getHeroes } },
        { provide: WeaponService, useValue: { getWeapons } },
        { provide: MessageService, useValue: { add: addMessage } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeroesComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the hero name instead of its Firebase id', () => {
    fixture.detectChanges();

    const list = fixture.nativeElement.querySelector('.entity-list') as HTMLElement;
    const heroLink = fixture.nativeElement.querySelector('.heroes a') as HTMLAnchorElement;
    const editLink = fixture.nativeElement.querySelector('.hero-edit-link') as HTMLAnchorElement;
    const favorite = heroLink.querySelector('.hero-favorite') as HTMLElement;
    const favoriteSlot = heroLink.querySelector('.hero-favorite-slot') as HTMLElement;
    expect(list).not.toBeNull();
    expect(heroLink.classList.contains('entity-view-link')).toBe(true);
    expect(editLink.classList.contains('entity-edit-link')).toBe(true);
    expect(heroLink.textContent).toContain('Hero A');
    expect(heroLink.textContent).not.toContain('hero-a1');
    const heroName = heroLink.querySelector('.hero-name') as HTMLElement;
    expect(heroName.classList.contains('hero-name')).toBe(true);
    expect(heroLink.getAttribute('href')).toBe('/detail/hero-a1');
    expect(favorite.textContent).toContain('★');
    expect(editLink.getAttribute('href')).toBe('/heroes/hero-a1/edit');
    expect(fixture.nativeElement.querySelectorAll('.hero-list-stat')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('.hero-stats-summary')?.textContent).toContain('10');
    const heroInfo = fixture.nativeElement.querySelector('.hero-list-info') as HTMLElement;
    expect(heroInfo.children[0].classList.contains('hero-list-heading')).toBe(true);
    expect(heroInfo.children[1].tagName.toLowerCase()).toBe('app-hero-stats-summary');
    expect(heroInfo.children[2].classList.contains('hero-favorite-slot')).toBe(true);
    expect(favoriteSlot.getAttribute('aria-label')).toBeNull();
    expect(getWeapons).toHaveBeenCalledWith(false);
  });

  it('should sort heroes by name by default and by effective PV when selected', () => {
    const archer = { ...hero, name: 'Archer', pv: 10 };
    const berserk = { ...hero, id: 'hero-b2', name: 'Berserk', pv: 14 };
    component.heroesModel.set([berserk, archer]);
    component.weapons.set([
      {
        id: 'weapon-a1',
        name: 'Armure',
        bonusPv: 5,
        bonusDegats: -5,
        bonusAttaque: 0,
        bonusEsquive: 0,
        equippedHeroIds: [archer.id],
      },
    ]);
    component.hasWeaponsLoaded.set(true);
    fixture.detectChanges();

    const getDisplayedHeroNames = (): string[] =>
      Array.from(
        fixture.nativeElement.querySelectorAll('.hero-name') as NodeListOf<HTMLElement>,
        (element) => element.textContent?.trim() ?? '',
      );
    expect(getDisplayedHeroNames()).toEqual(['Archer', 'Berserk']);

    (fixture.nativeElement.querySelector('.list-sort-menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('[data-sort-key="pv"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(getDisplayedHeroNames()).toEqual(['Berserk', 'Archer']);
    expect(component.sortLabel()).toBe('PV');

    (fixture.nativeElement.querySelector('.list-sort-direction') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(getDisplayedHeroNames()).toEqual(['Archer', 'Berserk']);
  });

  it('should filter heroes by name in the always-visible search field', () => {
    component.heroesModel.set([
      { ...hero, name: 'Archer' },
      { ...hero, id: 'hero-b2', name: 'Berserker' },
    ]);
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '#hero-list-search',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    searchInput.value = 'bers';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.hero-view-link')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.hero-view-link')?.textContent).toContain(
      'Berserker',
    );

    (fixture.nativeElement.querySelector('.list-search-clear') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.hero-view-link')).toHaveLength(2);
    searchInput.value = 'bers';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.list-search-inline')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.hero-view-link')).toHaveLength(1);
  });

  it('should show a search-specific empty state when no hero matches', () => {
    component.heroesModel.set([{ ...hero, name: 'Archer' }]);
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '#hero-list-search',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    searchInput.value = 'missing';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-list-message')?.textContent).toContain(
      'Aucun héros ne correspond à la recherche.',
    );
    expect(fixture.nativeElement.querySelector('.empty-list-message')?.textContent).not.toContain(
      'Aucun héros pour le moment',
    );
  });

  it('should disable stat sorting until weapon bonuses have loaded', () => {
    const weapons = new Subject<WeaponInterface[]>();
    getWeapons.mockReturnValueOnce(weapons);
    const loadingFixture = TestBed.createComponent(HeroesComponent);
    loadingFixture.detectChanges();

    (
      loadingFixture.nativeElement.querySelector('.list-sort-menu-button') as HTMLButtonElement
    ).click();
    loadingFixture.detectChanges();

    expect(
      (loadingFixture.nativeElement.querySelector('[data-sort-key="pv"]') as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    weapons.next([]);
    loadingFixture.detectChanges();

    expect(
      (loadingFixture.nativeElement.querySelector('[data-sort-key="pv"]') as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it('should reserve the same favorite column for heroes with and without a favorite star', () => {
    component.heroesModel.set([
      hero,
      {
        ...hero,
        id: 'hero-b2',
        name: 'Hero B',
        favori: false,
      },
    ]);
    fixture.detectChanges();

    const heroInfos = fixture.nativeElement.querySelectorAll(
      '.hero-list-info',
    ) as NodeListOf<HTMLElement>;
    const favoriteSlots = fixture.nativeElement.querySelectorAll(
      '.hero-favorite-slot',
    ) as NodeListOf<HTMLElement>;

    expect(heroInfos).toHaveLength(2);
    expect(favoriteSlots).toHaveLength(2);
    Array.from(heroInfos).forEach((heroInfo, index) => {
      expect(heroInfo.children[1].tagName.toLowerCase()).toBe('app-hero-stats-summary');
      expect(heroInfo.children[2]).toBe(favoriteSlots[index]);
    });
    expect(favoriteSlots[0].querySelector('.hero-favorite')).not.toBeNull();
    expect(favoriteSlots[1].querySelector('.hero-favorite')).toBeNull();
  });

  it('should replace the list with an empty state after a successful empty response', () => {
    getHeroes.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(HeroesComponent);
    emptyFixture.detectChanges();

    const message = emptyFixture.nativeElement.querySelector('.empty-list-message') as HTMLElement;
    expect(message.textContent).toContain('Aucun héros');
    expect(message.getAttribute('role')).toBe('status');
    expect(emptyFixture.nativeElement.querySelector('.entity-list')).toBeNull();
  });

  it('should not show an empty state while loading or after a load error', () => {
    const heroes = new Subject<HeroInterface[]>();
    getHeroes.mockReturnValueOnce(heroes);
    const loadingFixture = TestBed.createComponent(HeroesComponent);
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();

    heroes.error(new Error('Load failed'));
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();
    expect(addMessage).toHaveBeenCalledWith('Impossible de charger la liste des héros.');
  });
});
