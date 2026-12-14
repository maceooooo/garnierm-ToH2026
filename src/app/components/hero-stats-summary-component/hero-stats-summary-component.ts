import { Component, computed, input } from '@angular/core';
import { getEffectiveHeroStatDetails, type HeroStatKey } from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';

const HERO_STAT_ROWS: { key: HeroStatKey; accessibleLabel: string }[] = [
  { key: 'pv', accessibleLabel: 'Points de vie' },
  { key: 'degats', accessibleLabel: 'Dégâts' },
  { key: 'attaque', accessibleLabel: 'Attaque' },
  { key: 'esquive', accessibleLabel: 'Esquive' },
];

@Component({
  imports: [StatIconComponent],
  selector: 'app-hero-stats-summary',
  styleUrl: './hero-stats-summary-component.css',
  templateUrl: './hero-stats-summary-component.html',
})
export class HeroStatsSummaryComponent {
  hero = input.required<HeroInterface>();
  weapons = input.required<WeaponInterface[]>();

  statBreakdowns = computed(() => {
    const hero = this.hero();
    const equippedWeapons = this.weapons().filter((weapon) =>
      weapon.equippedHeroIds.includes(hero.id),
    );
    const details = getEffectiveHeroStatDetails(hero, equippedWeapons);

    return HERO_STAT_ROWS.map((stat) => ({
      ...stat,
      ...details[stat.key],
    }));
  });
}
