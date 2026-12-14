import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { WeaponInterface } from '../../data/weapon-interface';
import { MessageService } from '../../services/message-service';
import { InvalidWeaponDocumentError, WeaponService } from '../../services/weapon-service';
import { WeaponAssociationDialogComponent } from '../weapon-association-dialog/weapon-association-dialog';
import { WeaponStatsSummaryComponent } from '../weapon-stats-summary-component/weapon-stats-summary-component';

type WeaponSortKey = 'name' | 'bonusPv' | 'bonusDegats' | 'bonusAttaque' | 'bonusEsquive';

@Component({
  imports: [RouterLink, WeaponAssociationDialogComponent, WeaponStatsSummaryComponent],
  selector: 'app-weapons-component',
  styleUrl: './weapons-component.css',
  templateUrl: './weapons-component.html',
})
export class WeaponsComponent {
  private destroyRef = inject(DestroyRef);
  private weaponService = inject(WeaponService);
  private messageService = inject(MessageService);

  weapons = signal<WeaponInterface[]>([]);
  loadError = signal<string | null>(null);
  hasLoaded = signal(false);
  weaponToAssociate = signal<WeaponInterface | null>(null);
  sortCriteria: { key: WeaponSortKey; label: string }[] = [
    { key: 'name', label: 'Nom' },
    { key: 'bonusPv', label: 'Bonus de PV' },
    { key: 'bonusDegats', label: 'Bonus de dégâts' },
    { key: 'bonusAttaque', label: 'Bonus d’attaque' },
    { key: 'bonusEsquive', label: 'Bonus d’esquive' },
  ];
  sortKey = signal<WeaponSortKey>('name');
  sortLabel = computed(
    () => this.sortCriteria.find((criterion) => criterion.key === this.sortKey())?.label ?? 'Nom',
  );
  sortAscending = signal(true);
  sortMenuOpen = signal(false);
  searchTerm = signal('');
  sortedWeapons = computed(() => {
    const sortKey = this.sortKey();
    const direction = this.sortAscending() ? 1 : -1;
    const search = this.searchTerm().trim().toLocaleLowerCase('fr');

    return this.weapons()
      .filter((weapon) => weapon.name.toLocaleLowerCase('fr').includes(search))
      .sort((first, second) => {
        const comparison =
          sortKey === 'name'
            ? first.name.localeCompare(second.name, 'fr', { sensitivity: 'base' })
            : first[sortKey] - second[sortKey];
        return direction * comparison || first.id.localeCompare(second.id);
      });
  });

  setSort(key: WeaponSortKey): void {
    this.sortKey.set(key);
    this.sortMenuOpen.set(false);
  }

  toggleSortMenu(): void {
    this.sortMenuOpen.update((isOpen) => !isOpen);
  }

  toggleSortDirection(): void {
    this.sortAscending.update((ascending) => !ascending);
  }

  setSearchTerm(value: string): void {
    this.searchTerm.set(value);
  }

  updateSearchTerm(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.setSearchTerm(event.target.value);
    }
  }

  openAssociation(weapon: WeaponInterface): void {
    this.weaponToAssociate.set(weapon);
  }

  closeAssociation(): void {
    this.weaponToAssociate.set(null);
  }

  ngOnInit(): void {
    this.weaponService
      .getWeapons()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (weapons) => {
          this.weapons.set(weapons);
          this.loadError.set(null);
          this.hasLoaded.set(true);
        },
        error: (error: unknown) => {
          const message = this.getLoadErrorMessage(error);
          this.loadError.set(message);
          this.messageService.add(message);
        },
      });
  }

  private getLoadErrorMessage(error: unknown): string {
    if (error instanceof InvalidWeaponDocumentError) {
      return `${error.message} Vérifiez name, les bonus bonusPv, bonusDegats, bonusAttaque et bonusEsquive (entiers de -5 à 5, somme égale à 0), ainsi que equippedHeroIds (facultatif, liste d’identifiants de héros).`;
    }

    const code = this.getErrorCode(error);
    if (code === 'permission-denied' || code === 'unauthenticated') {
      return 'Lecture de la collection « armes » refusée par Firestore. Vérifiez les règles de lecture de cette collection.';
    }
    if (code) {
      return `Impossible de charger la collection « armes » (erreur Firestore : ${code}).`;
    }

    return 'Impossible de charger la liste des armes. Vérifiez la connexion et les données de la collection « armes ».';
  }

  private getErrorCode(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
      return undefined;
    }

    const code = error.code;
    return typeof code === 'string' ? code : undefined;
  }
}
