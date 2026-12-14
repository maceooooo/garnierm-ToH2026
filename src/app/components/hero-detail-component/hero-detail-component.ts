import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import {
  getEffectiveHeroStatDetails,
  InvalidHeroWeaponChangeError,
  getStatsBelowOneAfterWeaponChange,
  getWeaponChangeErrorMessage,
} from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { DeleteConfirmationComponent } from '../delete-confirmation-component/delete-confirmation-component';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';
import { WeaponStatsSummaryComponent } from '../weapon-stats-summary-component/weapon-stats-summary-component';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import { WeaponInterface } from '../../data/weapon-interface';
import { WeaponService } from '../../services/weapon-service';
import { NavigationHistoryService } from '../../services/navigation-history-service';
import { WeaponAssociationLimitError } from '../../data/hero-weapon-validation';

@Component({
  imports: [
    RouterLink,
    StatIconComponent,
    DeleteConfirmationComponent,
    WeaponStatsSummaryComponent,
  ],
  selector: 'app-hero-detail-component',
  styleUrl: '../shared/entity-detail.css',
  templateUrl: './hero-detail-component.html',
})
export class HeroDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private heroService = inject(HeroService);
  private weaponService = inject(WeaponService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private navigationHistory = inject(NavigationHistoryService);

  isDeleting = signal(false);
  isDeleteConfirmationOpen = signal(false);
  isDetachingWeapon = signal(false);
  weaponToDetach = signal<WeaponInterface | null>(null);
  detachErrors = signal<Record<string, string>>({});
  isLoading = signal(true);
  weapons = signal<WeaponInterface[]>([]);
  weaponLoadError = signal(false);

  hero = signal<HeroInterface | null>(null);
  // Les bonus sont dérivés des armes en temps réel; les statistiques de base restent inchangées en base.
  heroWithBonuses = computed(() => {
    const hero = this.hero();
    if (!hero) {
      return null;
    }

    const equippedWeapons = this.weapons().filter((weapon) =>
      weapon.equippedHeroIds.includes(hero.id),
    );
    return {
      ...hero,
      equippedWeapons,
      stats: getEffectiveHeroStatDetails(hero, equippedWeapons),
    };
  });

  goBack(): Promise<boolean> {
    return this.navigationHistory.goBack('/heroes');
  }

  ngOnInit(): void {
    this.weaponService
      .getWeapons(false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (weapons) => {
          this.weapons.set(weapons);
          this.weaponLoadError.set(false);
        },
        error: () => {
          this.weapons.set([]);
          this.weaponLoadError.set(true);
          this.messageService.add('Impossible de charger les bonus des armes équipées.');
        },
      });

    // Si l'identifiant change, switchMap remplace l'écoute précédente; la destruction du composant termine l'écoute courante.
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');
          this.isLoading.set(true);
          return id ? this.heroService.getHero(id) : of(undefined);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (hero) => {
          this.hero.set(hero ?? null);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.messageService.add('Impossible de charger les détails du héros.');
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

  openDetachConfirmation(weapon: WeaponInterface): void {
    if (!this.isDetachingWeapon()) {
      const hero = this.hero();
      if (hero) {
        const invalidStats = getStatsBelowOneAfterWeaponChange(
          hero,
          this.weapons(),
          weapon.id,
          false,
        );
        if (invalidStats.length > 0) {
          this.detachErrors.update((errors) => ({
            ...errors,
            [weapon.id]: getWeaponChangeErrorMessage(invalidStats),
          }));
          return;
        }
      }
      this.clearDetachError(weapon.id);
      this.weaponToDetach.set(weapon);
    }
  }

  clearDetachError(weaponId: string): void {
    this.detachErrors.update((errors) => {
      if (!(weaponId in errors)) {
        return errors;
      }

      const updatedErrors = { ...errors };
      delete updatedErrors[weaponId];
      return updatedErrors;
    });
  }

  closeDetachConfirmation(): void {
    if (!this.isDetachingWeapon()) {
      this.weaponToDetach.set(null);
    }
  }

  async detachWeapon(hero: HeroInterface, weapon: WeaponInterface): Promise<void> {
    if (this.isDetachingWeapon()) {
      return;
    }

    this.isDetachingWeapon.set(true);
    try {
      await this.weaponService.disassociateHero(weapon.id, hero.id);
    } catch (error) {
      this.isDetachingWeapon.set(false);
      if (error instanceof InvalidHeroWeaponChangeError) {
        this.detachErrors.update((errors) => ({ ...errors, [weapon.id]: error.message }));
      } else {
        this.messageService.add(
          'Impossible de détacher l’arme. Vérifiez la connexion et les règles Firestore.',
        );
      }
      return;
    }

    this.isDetachingWeapon.set(false);
    this.clearDetachError(weapon.id);
    this.weaponToDetach.set(null);
    this.messageService.add(`L’arme « ${weapon.name} » a été détachée de ${hero.name}.`);
  }

  async deleteHero(hero: HeroInterface): Promise<void> {
    if (this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    try {
      await this.heroService.deleteHero(hero.id);
    } catch (error) {
      this.isDeleting.set(false);
      if (error instanceof WeaponAssociationLimitError) {
        this.messageService.add(error.message);
        return;
      }
      this.messageService.add(
        'Impossible de supprimer le héros. Vérifiez la connexion et les règles Firestore.',
      );
      return;
    }

    this.messageService.add('Le héros a été supprimé.');
    this.isDeleteConfirmationOpen.set(false);
    await this.router.navigateByUrl('/heroes');
  }
}
