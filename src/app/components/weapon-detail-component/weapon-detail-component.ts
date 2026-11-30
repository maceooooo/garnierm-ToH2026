import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import {
  getStatsBelowOneAfterWeaponChange,
  getWeaponChangeErrorMessage,
  InvalidHeroWeaponChangeError,
} from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { DeleteConfirmationComponent } from '../delete-confirmation-component/delete-confirmation-component';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import { EquippedWeaponDeletionError, WeaponService } from '../../services/weapon-service';
import { WeaponAssociationDialogComponent } from '../weapon-association-dialog/weapon-association-dialog';
import { NavigationHistoryService } from '../../services/navigation-history-service';

@Component({
  imports: [
    RouterLink,
    StatIconComponent,
    DeleteConfirmationComponent,
    WeaponAssociationDialogComponent,
  ],
  selector: 'app-weapon-detail-component',
  styleUrl: '../shared/entity-detail.css',
  templateUrl: './weapon-detail-component.html',
})
export class WeaponDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private weaponService = inject(WeaponService);
  private heroService = inject(HeroService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private navigationHistory = inject(NavigationHistoryService);

  weapon = signal<WeaponInterface | null>(null);
  isLoading = signal(true);
  isDeleting = signal(false);
  isDeleteConfirmationOpen = signal(false);
  isAssociationOpen = signal(false);
  isDetachingHero = signal(false);
  heroToDetach = signal<HeroInterface | null>(null);
  detachErrors = signal<Record<string, string>>({});
  heroes = signal<HeroInterface[]>([]);
  weapons = signal<WeaponInterface[]>([]);
  hasLoadedHeroes = signal(false);
  heroLoadError = signal(false);
  weaponLoadError = signal(false);
  equippedHeroes = computed(() => {
    const weapon = this.weapon();
    if (!weapon) {
      return [];
    }

    const equippedHeroIds = new Set(weapon.equippedHeroIds);
    return this.heroes().filter((hero) => equippedHeroIds.has(hero.id));
  });

  ngOnInit(): void {
    this.heroService
      .getHeroes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (heroes) => {
          this.heroes.set(heroes);
          this.hasLoadedHeroes.set(true);
          this.heroLoadError.set(false);
        },
        error: () => {
          this.heroLoadError.set(true);
          this.messageService.add('Impossible de charger les héros équipés de cette arme.');
        },
      });

    this.weaponService
      .getWeapons(false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (weapons) => {
          this.weapons.set(weapons);
          this.weaponLoadError.set(false);
        },
        error: () => {
          this.weaponLoadError.set(true);
          this.messageService.add(
            'Impossible de vérifier les statistiques des héros avant dissociation.',
          );
        },
      });

    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');
          this.isLoading.set(true);
          return id ? this.weaponService.getWeapon(id) : of(undefined);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (weapon) => {
          this.weapon.set(weapon ?? null);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.messageService.add('Impossible de charger les détails de l’arme.');
        },
      });
  }

  openDeleteConfirmation(): void {
    if (!this.isDeleting()) {
      this.isDeleteConfirmationOpen.set(true);
    }
  }

  closeDeleteConfirmation(): void {
    if (!this.isDeleting()) {
      this.isDeleteConfirmationOpen.set(false);
    }
  }

  openAssociation(): void {
    this.isAssociationOpen.set(true);
  }

  closeAssociation(): void {
    this.isAssociationOpen.set(false);
  }

  openDetachConfirmation(hero: HeroInterface): void {
    if (this.isDetachingHero()) {
      return;
    }

    const weapon = this.weapon();
    if (!weapon) {
      return;
    }
    if (this.weaponLoadError()) {
      this.detachErrors.update((errors) => ({
        ...errors,
        [hero.id]: 'Impossible de vérifier les statistiques avant dissociation.',
      }));
      return;
    }

    const invalidStats = getStatsBelowOneAfterWeaponChange(hero, this.weapons(), weapon.id, false);
    if (invalidStats.length > 0) {
      this.detachErrors.update((errors) => ({
        ...errors,
        [hero.id]: getWeaponChangeErrorMessage(invalidStats),
      }));
      return;
    }

    this.clearDetachError(hero.id);
    this.heroToDetach.set(hero);
  }

  clearDetachError(heroId: string): void {
    this.detachErrors.update((errors) => {
      if (!(heroId in errors)) {
        return errors;
      }

      const updatedErrors = { ...errors };
      delete updatedErrors[heroId];
      return updatedErrors;
    });
  }

  closeDetachConfirmation(): void {
    if (!this.isDetachingHero()) {
      this.heroToDetach.set(null);
    }
  }

  async detachHero(hero: HeroInterface): Promise<void> {
    const weapon = this.weapon();
    if (this.isDetachingHero() || !weapon) {
      return;
    }

    this.isDetachingHero.set(true);
    try {
      await this.weaponService.disassociateHero(weapon.id, hero.id);
    } catch (error) {
      this.isDetachingHero.set(false);
      if (error instanceof InvalidHeroWeaponChangeError) {
        this.detachErrors.update((errors) => ({ ...errors, [hero.id]: error.message }));
      } else {
        this.messageService.add(
          'Impossible de dissocier le héros. Vérifiez la connexion et les règles Firestore.',
        );
      }
      return;
    }

    this.isDetachingHero.set(false);
    this.clearDetachError(hero.id);
    this.heroToDetach.set(null);
    this.messageService.add(`Le héros ${hero.name} a été dissocié de l’arme « ${weapon.name} ».`);
  }

  goBack(): Promise<boolean> {
    return this.navigationHistory.goBack('/weapons');
  }

  async deleteWeapon(weapon: WeaponInterface): Promise<void> {
    if (this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    try {
      await this.weaponService.deleteWeapon(weapon.id);
    } catch (error) {
      this.isDeleting.set(false);
      if (error instanceof EquippedWeaponDeletionError) {
        this.messageService.add(error.message);
        return;
      }
      this.messageService.add(
        'Impossible de supprimer l’arme. Vérifiez la connexion et les règles Firestore.',
      );
      return;
    }

    this.messageService.add('L’arme a été supprimée.');
    this.isDeleteConfirmationOpen.set(false);
    await this.router.navigateByUrl('/weapons');
  }
}
