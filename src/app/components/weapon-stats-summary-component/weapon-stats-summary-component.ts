import { Component, input } from '@angular/core';
import { WeaponInterface } from '../../data/weapon-interface';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';

@Component({
  imports: [StatIconComponent],
  selector: 'app-weapon-stats-summary',
  styleUrl: './weapon-stats-summary-component.css',
  templateUrl: './weapon-stats-summary-component.html',
})
export class WeaponStatsSummaryComponent {
  weapon = input.required<WeaponInterface>();

  formatBonus(value: number): string {
    return value > 0 ? `+${value}` : `${value}`;
  }
}
