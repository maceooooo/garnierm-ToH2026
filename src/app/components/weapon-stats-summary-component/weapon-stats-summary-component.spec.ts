import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WeaponInterface } from '../../data/weapon-interface';
import { WeaponStatsSummaryComponent } from './weapon-stats-summary-component';

describe('WeaponStatsSummaryComponent', () => {
  let fixture: ComponentFixture<WeaponStatsSummaryComponent>;
  const weapon: WeaponInterface = {
    id: 'weapon-a1',
    name: 'Épée',
    bonusPv: 2,
    bonusDegats: -1,
    bonusAttaque: 0,
    bonusEsquive: -1,
    equippedHeroIds: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WeaponStatsSummaryComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(WeaponStatsSummaryComponent);
    fixture.componentRef.setInput('weapon', weapon);
    fixture.detectChanges();
  });

  it('should show all four signed bonuses with their matching icons and labels', () => {
    const stats = fixture.nativeElement.querySelectorAll(
      '.weapon-list-stat',
    ) as NodeListOf<HTMLElement>;

    expect(Array.from(stats, (stat) => stat.textContent?.trim())).toEqual(['+2', '-1', '0', '-1']);
    expect(Array.from(stats, (stat) => stat.getAttribute('aria-label'))).toEqual([
      'Bonus points de vie : +2',
      'Bonus dégâts : -1',
      'Bonus attaque : 0',
      'Bonus esquive : -1',
    ]);
    expect(fixture.nativeElement.querySelectorAll('app-stat-icon svg')).toHaveLength(4);
  });

  it('should display the weapon bonuses in one row when inline mode is enabled', () => {
    fixture.componentRef.setInput('inline', true);
    fixture.detectChanges();

    const summary = fixture.nativeElement.querySelector('.weapon-stats-summary') as HTMLElement;
    expect(summary.classList.contains('weapon-stats-summary-inline')).toBe(true);
    expect(getComputedStyle(summary).display).toBe('flex');
    expect(getComputedStyle(summary).flexWrap).toBe('nowrap');
    expect(summary.querySelectorAll('.weapon-list-stat')).toHaveLength(4);
  });
});
