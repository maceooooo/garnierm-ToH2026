import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { HeroInterface } from '../../data/heroInterface';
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
  const getWeapons = vi.fn(() => of([]));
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
