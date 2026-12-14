import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
  RouterLink,
} from '@angular/router';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { MessageService } from '../../services/message-service';
import { NavigationHistoryService } from '../../services/navigation-history-service';
import { WeaponService } from '../../services/weapon-service';
import { HeroService } from '../../services/hero-service';
import { WeaponDetailComponent } from './weapon-detail-component';

describe('WeaponDetailComponent', () => {
  let fixture: ComponentFixture<WeaponDetailComponent>;
  let component: WeaponDetailComponent;
  let deleteWeapon: ReturnType<typeof vi.fn>;
  let addMessage: ReturnType<typeof vi.fn>;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;
  let goBack: ReturnType<typeof vi.fn>;
  let disassociateHero: ReturnType<typeof vi.fn>;
  const hero: HeroInterface = {
    id: 'hero-a1',
    name: 'Archer',
    favori: true,
    pv: 10,
    degats: 10,
    attaque: 10,
    esquive: 10,
  };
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
    deleteWeapon = vi.fn().mockResolvedValue(undefined);
    addMessage = vi.fn();
    goBack = vi.fn().mockResolvedValue(true);
    disassociateHero = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [WeaponDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: weapon.id })) },
        },
        {
          provide: WeaponService,
          useValue: {
            getWeapons: () => of([]),
            getWeapon: (id: string) =>
              of<WeaponInterface | undefined>(id === weapon.id ? weapon : undefined),
            deleteWeapon,
            disassociateHero,
            associateHero: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: HeroService,
          useValue: {
            getHeroes: () => of([hero]),
          },
        },
        { provide: MessageService, useValue: { add: addMessage } },
        { provide: NavigationHistoryService, useValue: { goBack } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WeaponDetailComponent);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should display all bonuses and their shared stat icons', () => {
    fixture.detectChanges();

    const bonuses = fixture.nativeElement.querySelector('.weapon-bonuses') as HTMLElement;
    expect(bonuses.classList.contains('entity-attributes')).toBe(true);
    expect(bonuses.parentElement?.classList.contains('entity-detail-content')).toBe(true);
    expect(fixture.nativeElement.querySelector('.weapon-back-link')).toBeNull();
    expect(bonuses.textContent).toContain('Bonus de PV : 0');
    expect(bonuses.textContent).toContain('Bonus de dégâts : 2');
    expect(bonuses.textContent).toContain('Bonus d’attaque : -1');
    expect(bonuses.textContent).toContain('Bonus d’esquive : -1');
    expect(bonuses.querySelectorAll('app-stat-icon')).toHaveLength(4);
  });

  it('should go back from the weapon detail page', () => {
    fixture.detectChanges();

    const backButton = fixture.nativeElement.querySelector(
      '.entity-back-action',
    ) as HTMLButtonElement;
    expect(backButton.getAttribute('aria-label')).toBe('Retour à la page précédente');
    expect(backButton.querySelector('.entity-back-arrow')?.getAttribute('viewBox')).toBe(
      '0 0 24 24',
    );
    expect(backButton.querySelector('.entity-back-arrow')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(backButton.textContent).toContain('Retour');
    expect(backButton.previousElementSibling?.classList.contains('equipped-heroes')).toBe(true);

    backButton.click();

    expect(goBack).toHaveBeenCalledWith('/weapons');
  });

  it('should link to edit and share the delete confirmation dialog', () => {
    fixture.detectChanges();

    const editButton = fixture.debugElement.query(By.css('.weapon-edit-action'));
    const deleteButton = fixture.nativeElement.querySelector(
      '.weapon-delete-action',
    ) as HTMLButtonElement;
    expect(editButton.nativeElement.tagName).toBe('BUTTON');
    expect(editButton.nativeElement.classList.contains('entity-action')).toBe(true);
    const editRoute = editButton.injector.get(RouterLink).urlTree;
    expect(editRoute?.toString()).toBe('/weapons/weapon-a1/edit?returnTo=detail');
    expect(deleteButton.getAttribute('aria-label')).toBe('Supprimer Épée');

    deleteButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Épée');
    expect(deleteWeapon).not.toHaveBeenCalled();
  });

  it('should open the hero selection dialog from weapon details', () => {
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.weapon-associate-action') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Associer l’arme à un héros');
    expect(fixture.nativeElement.querySelector('.association-hero')?.textContent).toContain(
      'Archer',
    );
  });

  it('should list equipped heroes with links to their detail pages', () => {
    component.weapon.set({ ...weapon, equippedHeroIds: [hero.id] });
    component.heroes.set([hero]);
    component.hasLoadedHeroes.set(true);
    fixture.detectChanges();

    const section = fixture.nativeElement.querySelector('.equipped-heroes') as HTMLElement;
    const heroLink = section.querySelector('.equipped-hero-link') as HTMLAnchorElement;
    const detachButton = section.querySelector('.detach-weapon-button') as HTMLButtonElement;

    expect(section.textContent).toContain('Héros équipés');
    expect(heroLink.textContent).toContain('Archer');
    expect(getComputedStyle(heroLink).width).toBe('140px');
    const equippedHeroName = heroLink.querySelector('.equipped-entity-name') as HTMLElement;
    expect(getComputedStyle(equippedHeroName).textOverflow).toBe('ellipsis');
    expect(getComputedStyle(equippedHeroName).whiteSpace).toBe('nowrap');
    expect(
      getComputedStyle(fixture.nativeElement.querySelector('.entity-detail-name') as HTMLElement)
        .textOverflow,
    ).toBe('ellipsis');
    expect(
      getComputedStyle(fixture.nativeElement.querySelector('.entity-info-name') as HTMLElement)
        .textOverflow,
    ).toBe('ellipsis');
    expect(heroLink.getAttribute('href')).toBe('/detail/hero-a1');
    expect(detachButton.getAttribute('aria-label')).toBe('Dissocier Archer de Épée');
  });

  it('should show an empty state when no heroes are equipped', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.no-equipped-heroes')?.textContent).toContain(
      'Aucun héros équipé.',
    );
    expect(fixture.nativeElement.querySelector('.equipped-hero-list')).toBeNull();
  });

  it('should ask for confirmation before dissociating an equipped hero', () => {
    component.weapon.set({ ...weapon, equippedHeroIds: [hero.id] });
    component.heroes.set([hero]);
    component.weapons.set([{ ...weapon, equippedHeroIds: [hero.id] }]);
    component.hasLoadedHeroes.set(true);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.detach-weapon-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Dissocier le héros ?');
    expect(fixture.nativeElement.textContent).toContain(
      '« Archer » ne sera plus équipé de « Épée ».',
    );
    expect(disassociateHero).not.toHaveBeenCalled();
  });

  it('should mark the detach button and explain when dissociation lowers a stat below one', () => {
    const lowStatHero = { ...hero, pv: 1, degats: 1, attaque: 1, esquive: 1 };
    const equippedWeapon: WeaponInterface = {
      ...weapon,
      bonusPv: 2,
      bonusDegats: -2,
      bonusAttaque: 0,
      bonusEsquive: 0,
      equippedHeroIds: [hero.id],
    };
    const balancingWeapon: WeaponInterface = {
      ...weapon,
      id: 'weapon-b2',
      name: 'Bouclier',
      bonusPv: -2,
      bonusDegats: 2,
      bonusAttaque: 0,
      bonusEsquive: 0,
      equippedHeroIds: [hero.id],
    };
    component.weapon.set(equippedWeapon);
    component.heroes.set([lowStatHero]);
    component.weapons.set([equippedWeapon, balancingWeapon]);
    component.hasLoadedHeroes.set(true);
    fixture.detectChanges();

    const detachButton = fixture.nativeElement.querySelector(
      '.detach-weapon-button',
    ) as HTMLButtonElement;
    detachButton.click();
    fixture.detectChanges();

    expect(detachButton.classList.contains('detach-weapon-invalid')).toBe(true);
    expect(detachButton.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain(
      'Cette opération ferait passer PV sous 1 pour ce héros.',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Dissocier le héros ?');
    expect(disassociateHero).not.toHaveBeenCalled();
  });

  it('should dissociate the hero after confirmation', async () => {
    component.weapon.set({ ...weapon, equippedHeroIds: [hero.id] });
    component.heroes.set([hero]);
    component.weapons.set([{ ...weapon, equippedHeroIds: [hero.id] }]);
    component.hasLoadedHeroes.set(true);
    component.openDetachConfirmation(hero);

    await component.detachHero(hero);

    expect(disassociateHero).toHaveBeenCalledWith('weapon-a1', 'hero-a1');
    expect(component.heroToDetach()).toBeNull();
    expect(addMessage).toHaveBeenCalledWith('Le héros Archer a été dissocié de l’arme « Épée ».');
  });

  it('should delete only after confirmation and return to the weapon list', async () => {
    component.openDeleteConfirmation();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.delete-confirm-button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(deleteWeapon).toHaveBeenCalledWith('weapon-a1');
    expect(navigateByUrl).toHaveBeenCalledWith('/weapons');
    expect(addMessage).toHaveBeenCalledWith('L’arme a été supprimée.');
  });

  it('should report deletion failures and remain on the detail page', async () => {
    deleteWeapon.mockRejectedValueOnce(new Error('permission-denied'));
    await component.deleteWeapon(weapon);

    expect(addMessage).toHaveBeenCalledWith(
      'Impossible de supprimer l’arme. Vérifiez la connexion et les règles Firestore.',
    );
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(component.isDeleting()).toBe(false);
  });
});
