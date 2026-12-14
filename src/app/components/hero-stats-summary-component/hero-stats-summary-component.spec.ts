import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroStatsSummaryComponent } from './hero-stats-summary-component';

describe('HeroStatsSummaryComponent', () => {
  let fixture: ComponentFixture<HeroStatsSummaryComponent>;
  const hero: HeroInterface = {
    id: 'hero-a1',
    name: 'Hero A',
    favori: false,
    pv: 10,
    degats: 11,
    attaque: 12,
    esquive: 7,
  };
  const equippedWeapon: WeaponInterface = {
    id: 'weapon-a1',
    name: 'Épée',
    bonusPv: 2,
    bonusDegats: -1,
    bonusAttaque: -2,
    bonusEsquive: 1,
    equippedHeroIds: ['hero-a1'],
  };
  const otherWeapon: WeaponInterface = {
    ...equippedWeapon,
    id: 'weapon-b2',
    name: 'Autre arme',
    bonusPv: 5,
    equippedHeroIds: ['hero-b2'],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeroStatsSummaryComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HeroStatsSummaryComponent);
    fixture.componentRef.setInput('hero', hero);
    fixture.componentRef.setInput('weapons', [equippedWeapon, otherWeapon]);
    fixture.detectChanges();
  });

  it('should show each stat calculation with its matching icon', () => {
    const stats = fixture.nativeElement.querySelectorAll(
      '.hero-list-stat',
    ) as NodeListOf<HTMLElement>;

    expect(Array.from(stats, (stat) => stat.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '10 + 2',
      '11 − 1',
      '12 − 2',
      '7 + 1',
    ]);
    expect(Array.from(stats, (stat) => stat.getAttribute('aria-label'))).toEqual([
      'Points de vie : 10 + 2',
      'Dégâts : 11 − 1',
      'Attaque : 12 − 2',
      'Esquive : 7 + 1',
    ]);
    expect(fixture.nativeElement.querySelectorAll('app-stat-icon svg')).toHaveLength(4);
  });

  it('should arrange the calculations in a wrapping row below the hero name', () => {
    const summary = fixture.nativeElement.querySelector('.hero-stats-summary') as HTMLElement;

    expect(getComputedStyle(summary).display).toBe('flex');
    expect(getComputedStyle(summary).flexWrap).toBe('wrap');
    expect(getComputedStyle(summary).gap).toBe('10px 24px');
  });

  it('should update totals when the weapons snapshot changes', () => {
    fixture.componentRef.setInput('weapons', [{ ...equippedWeapon, bonusPv: 4 }, otherWeapon]);
    fixture.detectChanges();

    expect(
      (fixture.nativeElement.querySelector('.hero-list-stat') as HTMLElement).textContent
        ?.replace(/\s+/g, ' ')
        .trim(),
    ).toBe('10 + 4');
  });
});
