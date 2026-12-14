import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import { WeaponService } from '../../services/weapon-service';
import { DashboardComponent } from './dashboard-component';

// Le test vérifie que le tableau de bord peut être créé avec son fournisseur de navigation.
describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  const hero: HeroInterface = {
    id: 'hero-b2',
    name: 'Hero B',
    favori: true,
    pv: 10,
    degats: 10,
    attaque: 10,
    esquive: 10,
  };
  const getHeroes = vi.fn(() => of([hero]));
  const getWeapons = vi.fn(() => of([] as WeaponInterface[]));
  const addMessage = vi.fn();

  beforeEach(async () => {
    getHeroes.mockClear();
    getWeapons.mockClear();
    addMessage.mockClear();
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: HeroService, useValue: { getHeroes } },
        { provide: WeaponService, useValue: { getWeapons } },
        { provide: MessageService, useValue: { add: addMessage } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the hero name instead of its Firebase id', () => {
    fixture.detectChanges();

    const heroLink = fixture.nativeElement.querySelector('.heroes a') as HTMLAnchorElement;
    const editLink = fixture.nativeElement.querySelector('.hero-edit-link') as HTMLAnchorElement;
    expect(heroLink.closest('ul')?.classList.contains('entity-list')).toBe(true);
    expect(heroLink.classList.contains('entity-view-link')).toBe(true);
    expect(editLink.classList.contains('entity-edit-link')).toBe(true);
    expect(heroLink.textContent).toContain('Hero B');
    expect(heroLink.textContent).not.toContain('hero-b2');
    expect(heroLink.getAttribute('href')).toBe('/detail/hero-b2');
    expect(heroLink.querySelector('.hero-favorite')?.textContent).toContain('★');
    expect(editLink.getAttribute('href')).toBe('/heroes/hero-b2/edit?returnTo=dashboard');
    expect(fixture.nativeElement.querySelectorAll('.hero-list-stat')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('.hero-stats-summary')?.textContent).toContain('10');
    const heroInfo = fixture.nativeElement.querySelector('.hero-list-info') as HTMLElement;
    expect(heroInfo.children[0].classList.contains('hero-list-heading')).toBe(true);
    expect(heroInfo.children[1].tagName.toLowerCase()).toBe('app-hero-stats-summary');
    expect(heroInfo.children[2].classList.contains('hero-favorite-slot')).toBe(true);
    expect(heroInfo.children[2].querySelector('.hero-favorite')?.textContent).toContain('★');
  });

  it('should request only favorites for the dashboard', () => {
    expect(getHeroes).toHaveBeenLastCalledWith(-1, true);
    expect(getWeapons).toHaveBeenCalledWith(false);
  });

  it('should sort favorite heroes by name by default and by effective stat in either direction', () => {
    const archer = { ...hero, id: 'hero-a1', name: 'Archer', pv: 10 };
    const berserk = { ...hero, id: 'hero-c3', name: 'Berserk', pv: 14 };
    const wizard = { ...hero, id: 'hero-b2', name: 'Wizard', pv: 8 };
    component.heroesModel.set([berserk, wizard, archer]);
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
    expect(getDisplayedHeroNames()).toEqual(['Archer', 'Berserk', 'Wizard']);

    (fixture.nativeElement.querySelector('.list-sort-menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('[data-sort-key="pv"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(getDisplayedHeroNames()).toEqual(['Wizard', 'Berserk', 'Archer']);
    expect(component.sortLabel()).toBe('PV');

    (fixture.nativeElement.querySelector('.list-sort-direction') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(getDisplayedHeroNames()).toEqual(['Archer', 'Berserk', 'Wizard']);
  });

  it('should search favorite heroes by name in the always-visible field', () => {
    component.heroesModel.set([
      { ...hero, id: 'hero-a1', name: 'Archer' },
      { ...hero, id: 'hero-b2', name: 'Berserker' },
    ]);
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '#dashboard-list-search',
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    searchInput.value = 'bers';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.hero-view-link')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.hero-view-link')?.textContent).toContain(
      'Berserker',
    );
  });

  it('should disable stat sorting until weapon bonuses have loaded', () => {
    const weapons = new Subject<WeaponInterface[]>();
    getWeapons.mockReturnValueOnce(weapons);
    const loadingFixture = TestBed.createComponent(DashboardComponent);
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

  it('should display every favorite returned by the service', () => {
    const additionalHeroes = Array.from({ length: 5 }, (_, index) => ({
      ...hero,
      id: `hero-${index}`,
      name: `Hero ${index}`,
    }));
    getHeroes.mockReturnValueOnce(of(additionalHeroes));
    const allFavoritesFixture = TestBed.createComponent(DashboardComponent);
    allFavoritesFixture.detectChanges();

    expect(allFavoritesFixture.nativeElement.querySelectorAll('.hero-view-link')).toHaveLength(5);
  });

  it('should replace the list with an empty state when there are no favorites', () => {
    getHeroes.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(DashboardComponent);
    emptyFixture.detectChanges();

    const message = emptyFixture.nativeElement.querySelector('.empty-list-message') as HTMLElement;
    expect(message.textContent).toContain('Aucun héros favori');
    expect(message.getAttribute('role')).toBe('status');
    expect(emptyFixture.nativeElement.querySelector('.entity-list')).toBeNull();
  });

  it('should not show an empty state while favorites are loading or after an error', () => {
    const heroes = new Subject<HeroInterface[]>();
    getHeroes.mockReturnValueOnce(heroes);
    const loadingFixture = TestBed.createComponent(DashboardComponent);
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();

    heroes.error(new Error('Load failed'));
    loadingFixture.detectChanges();

    expect(loadingFixture.nativeElement.querySelector('.empty-list-message')).toBeNull();
    expect(addMessage).toHaveBeenCalledWith('Impossible de charger les héros du tableau de bord.');
  });
});
