import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getEffectiveHeroStats } from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroService } from '../../services/hero-service';
import { RouterLink } from '@angular/router';
import { MessageService } from '../../services/message-service';
import { WeaponService } from '../../services/weapon-service';
import { HeroStatsSummaryComponent } from '../hero-stats-summary-component/hero-stats-summary-component';

type HeroSortKey = 'name' | 'pv' | 'degats' | 'attaque' | 'esquive';

@Component({
  imports: [RouterLink, HeroStatsSummaryComponent],
  selector: 'app-heroes-component',
  styleUrl: './heroes-component.css',
  templateUrl: './heroes-component.html',
})
export class HeroesComponent {
  private destroyRef = inject(DestroyRef);
  // La liste et les fiches lisent la même collection via le service, sans copie de données propre à cette vue.
  private heroService = inject(HeroService);
  private weaponService = inject(WeaponService);
  private messageService = inject(MessageService);

  heroesModel = signal<HeroInterface[]>([]);
  weapons = signal<WeaponInterface[]>([]);
  hasLoaded = signal(false);
  hasWeaponsLoaded = signal(false);
  weaponLoadError = signal(false);
  sortCriteria: { key: HeroSortKey; label: string }[] = [
    { key: 'name', label: 'Nom' },
    { key: 'pv', label: 'PV' },
    { key: 'degats', label: 'Dégâts' },
    { key: 'attaque', label: 'Attaque' },
    { key: 'esquive', label: 'Esquive' },
  ];
  sortKey = signal<HeroSortKey>('name');
  sortLabel = computed(
    () => this.sortCriteria.find((criterion) => criterion.key === this.sortKey())?.label ?? 'Nom',
  );
  sortAscending = signal(true);
  sortMenuOpen = signal(false);
  searchTerm = signal('');
  canSortByStats = computed(() => this.hasWeaponsLoaded() && !this.weaponLoadError());
  sortedHeroes = computed(() => {
    const sortKey = this.sortKey();
    const direction = this.sortAscending() ? 1 : -1;
    const search = this.searchTerm().trim().toLocaleLowerCase('fr');
    const heroes = this.heroesModel().filter((hero) =>
      hero.name.toLocaleLowerCase('fr').includes(search),
    );

    if (sortKey === 'name') {
      return heroes.sort(
        (first, second) =>
          direction * first.name.localeCompare(second.name, 'fr', { sensitivity: 'base' }) ||
          first.id.localeCompare(second.id),
      );
    }

    const weapons = this.weapons();
    const heroesWithStatValues = heroes.map((hero) => ({
      hero,
      value: getEffectiveHeroStats(
        hero,
        weapons.filter((weapon) => weapon.equippedHeroIds.includes(hero.id)),
      )[sortKey],
    }));

    return heroesWithStatValues
      .sort(
        (first, second) =>
          direction * (first.value - second.value) || first.hero.id.localeCompare(second.hero.id),
      )
      .map(({ hero }) => hero);
  });

  setSort(key: HeroSortKey): void {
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

  ngOnInit() {
    this.heroService
      .getHeroes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (heroes) => {
          this.heroesModel.set(heroes);
          this.hasLoaded.set(true);
        },
        error: () => this.messageService.add('Impossible de charger la liste des héros.'),
      });

    this.weaponService
      .getWeapons(false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (weapons) => {
          this.weapons.set(weapons);
          this.hasWeaponsLoaded.set(true);
          this.weaponLoadError.set(false);
        },
        error: () => {
          this.hasWeaponsLoaded.set(false);
          this.weaponLoadError.set(true);
          this.messageService.add(
            'Impossible de charger les bonus des armes ; les statistiques totales des héros sont indisponibles.',
          );
        },
      });
  }
}
