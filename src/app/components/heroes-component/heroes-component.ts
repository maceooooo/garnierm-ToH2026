import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { HeroService } from '../../services/hero-service';
import { RouterLink } from '@angular/router';
import { MessageService } from '../../services/message-service';
import { WeaponService } from '../../services/weapon-service';
import { HeroStatsSummaryComponent } from '../hero-stats-summary-component/hero-stats-summary-component';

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
