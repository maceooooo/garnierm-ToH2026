import { Component, computed, input } from '@angular/core';
import { getEffectiveHeroStats } from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';

@Component({
  imports: [StatIconComponent],
  selector: 'app-hero-stats-summary',
  styleUrl: './hero-stats-summary-component.css',
  templateUrl: './hero-stats-summary-component.html',
})
export class HeroStatsSummaryComponent {
  hero = input.required<HeroInterface>();
  weapons = input.required<WeaponInterface[]>();

  effectiveStats = computed(() => {
    const hero = this.hero();
    const equippedWeapons = this.weapons().filter((weapon) =>
      weapon.equippedHeroIds.includes(hero.id),
    );
    return getEffectiveHeroStats(hero, equippedWeapons);
  });
}
