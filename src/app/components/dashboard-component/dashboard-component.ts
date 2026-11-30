import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { HeroService } from '../../services/hero-service';
import { HeroInterface } from '../../data/heroInterface';
import { MessageService } from '../../services/message-service';
import { WeaponInterface } from '../../data/weapon-interface';
import { WeaponService } from '../../services/weapon-service';
import { HeroStatsSummaryComponent } from '../hero-stats-summary-component/hero-stats-summary-component';

@Component({
  imports: [RouterLink, HeroStatsSummaryComponent],
  selector: 'app-dashboard-component',
  styleUrl: './dashboard-component.css',
  templateUrl: './dashboard-component.html',
})
export class DashboardComponent {
  private destroyRef = inject(DestroyRef);
  // Le service filtre les favoris et les trie par nom; le tableau de bord les affiche tous.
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
      .getHeroes(-1, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (heroes) => {
          this.heroesModel.set(heroes);
          this.hasLoaded.set(true);
        },
        error: () => this.messageService.add('Impossible de charger les héros du tableau de bord.'),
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
