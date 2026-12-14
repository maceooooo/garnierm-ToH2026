import { Component, input } from '@angular/core';
import { WeaponInterface } from '../../data/weapon-interface';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';

@Component({
  imports: [StatIconComponent],
  host: {
    '[class.weapon-stats-summary-host-inline]': 'inline()',
  },
  selector: 'app-weapon-stats-summary',
  styleUrl: './weapon-stats-summary-component.css',
  templateUrl: './weapon-stats-summary-component.html',
})
export class WeaponStatsSummaryComponent {
  weapon = input.required<WeaponInterface>();
  inline = input(false);

  formatBonus(value: number): string {
    return value > 0 ? `+${value}` : `${value}`;
  }
}
