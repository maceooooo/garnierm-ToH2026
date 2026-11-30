import { Component, computed, input, output, signal } from '@angular/core';
import {
  getStatsBelowOneForLoadout,
  getWeaponChangeErrorMessage,
  MAX_EQUIPPED_WEAPONS,
} from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';

@Component({
  selector: 'app-hero-weapon-picker',
  styleUrl: './hero-weapon-picker.css',
  templateUrl: './hero-weapon-picker.html',
})
export class HeroWeaponPickerComponent {
  hero = input.required<HeroInterface>();
  weapons = input<WeaponInterface[]>([]);
  equippedWeaponIds = input<string[]>([]);
  selectedWeaponIds = input<string[]>([]);
  remainingWeaponSlots = input(MAX_EQUIPPED_WEAPONS);
  close = output<void>();
  selectionChange = output<string[]>();

  searchTerm = signal('');
  selection = signal<string[]>([]);
  selectionLimitReached = signal(false);

  availableWeapons = computed(() => {
    const equippedIds = new Set(this.equippedWeaponIds());
    return this.weapons().filter((weapon) => !equippedIds.has(weapon.id));
  });

  filteredWeapons = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase('fr');
    return this.availableWeapons().filter((weapon) =>
      weapon.name.toLocaleLowerCase('fr').includes(search),
    );
  });

  selectionError = computed(() => {
    if (this.selection().length === 0) {
      return null;
    }

    const invalidStats = getStatsBelowOneForLoadout(this.hero(), this.weapons(), this.selection());
    return invalidStats.length > 0 ? getWeaponChangeErrorMessage(invalidStats) : null;
  });

  ngOnInit(): void {
    this.selection.set([...this.selectedWeaponIds()]);
  }

  updateSearchTerm(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchTerm.set(event.target.value);
    }
  }

  toggleWeapon(weaponId: string): void {
    const selected = this.selection();
    if (selected.includes(weaponId)) {
      this.selection.set(selected.filter((id) => id !== weaponId));
      this.selectionLimitReached.set(false);
    } else if (selected.length < this.remainingWeaponSlots()) {
      this.selection.set([...selected, weaponId]);
      this.selectionLimitReached.set(false);
    } else {
      this.selectionLimitReached.set(true);
    }
  }

  confirmSelection(): void {
    this.selectionChange.emit(this.selection());
  }
}
