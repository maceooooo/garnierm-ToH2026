import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormField, form, max, min, required, schema } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, of, switchMap, tap } from 'rxjs';
import { HeroService } from '../../services/hero-service';
import { MessageService } from '../../services/message-service';
import {
  getEffectiveHeroStatDetails,
  getStatsBelowOneForLoadout,
  getWeaponChangeErrorMessage,
  HeroStatKey,
  InvalidHeroWeaponChangeError,
  MAX_EQUIPPED_WEAPONS,
  MissingWeaponError,
  WeaponAssociationLimitError,
} from '../../data/hero-weapon-validation';
import { HeroInterface } from '../../data/heroInterface';
import { WeaponInterface } from '../../data/weapon-interface';
import { StatIconComponent } from '../stat-icon-component/stat-icon-component';
import { HeroWeaponPickerComponent } from '../hero-weapon-picker/hero-weapon-picker';
import { WeaponService } from '../../services/weapon-service';

@Component({
  imports: [FormField, RouterLink, StatIconComponent, HeroWeaponPickerComponent],
  selector: 'app-hero-form-component',
  styleUrl: '../shared/entity-form.css',
  templateUrl: './hero-form-component.html',
})
export class HeroFormComponent {
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private heroService = inject(HeroService);
  private weaponService = inject(WeaponService);
  private messageService = inject(MessageService);
  private router = inject(Router);

  heroId = signal<string | null>(null);
  isEditing = computed(() => this.heroId() !== null);
  returnTo = signal<'dashboard' | 'detail' | null>(null);
  cancelRoute = computed(() => {
    if (this.returnTo() === 'dashboard') {
      return ['/dashboard'];
    }

    const heroId = this.heroId();
    return this.returnTo() === 'detail' && heroId ? ['/detail', heroId] : ['/heroes'];
  });
  isLoading = signal(false);
  isSaving = signal(false);
  updateError = signal<string | null>(null);
  updateErrorStats = signal<HeroStatKey[]>([]);
  weapons = signal<WeaponInterface[]>([]);
  weaponsLoaded = signal(false);
  weaponLoadError = signal(false);
  isWeaponPickerOpen = signal(false);
  pendingWeaponIds = signal<string[]>([]);
  initialStats = signal<Pick<HeroInterface, 'pv' | 'degats' | 'attaque' | 'esquive'> | null>(null);
  heroModel = signal({ name: '', favori: false, pv: 10, degats: 10, attaque: 10, esquive: 10 });
  allocatedPoints = computed(() => {
    const { pv, degats, attaque, esquive } = this.heroModel();
    return pv + degats + attaque + esquive;
  });
  hasValidAllocation = computed(() => {
    const { pv, degats, attaque, esquive } = this.heroModel();
    return (
      [pv, degats, attaque, esquive].every((stat) => Number.isInteger(stat) && stat >= 1) &&
      this.allocatedPoints() <= 40
    );
  });
  heroPreview = computed<HeroInterface>(() => ({
    id: this.heroId() ?? '__new-hero__',
    ...this.heroModel(),
  }));
  equippedWeapons = computed(() => {
    const heroId = this.heroId();
    return heroId ? this.weapons().filter((weapon) => weapon.equippedHeroIds.includes(heroId)) : [];
  });
  pendingWeapons = computed(() => {
    const pendingIds = new Set(this.pendingWeaponIds());
    return this.weapons().filter((weapon) => pendingIds.has(weapon.id));
  });
  missingPendingWeaponIds = computed(() => {
    const availableIds = new Set(this.weapons().map((weapon) => weapon.id));
    return this.pendingWeaponIds().filter((id) => !availableIds.has(id));
  });
  remainingWeaponSlots = computed(() =>
    Math.max(0, MAX_EQUIPPED_WEAPONS - this.equippedWeapons().length),
  );
  previewWeapons = computed(() => [...this.equippedWeapons(), ...this.pendingWeapons()]);
  previewStats = computed(() =>
    getEffectiveHeroStatDetails(this.heroPreview(), this.previewWeapons()),
  );
  previewStatRows = computed(() => {
    const stats = this.previewStats();
    return [
      { key: 'pv' as const, label: 'Points de vie (PV)', ...stats.pv },
      { key: 'degats' as const, label: 'Dégâts', ...stats.degats },
      { key: 'attaque' as const, label: 'Attaque', ...stats.attaque },
      { key: 'esquive' as const, label: 'Esquive', ...stats.esquive },
    ];
  });
  invalidLoadoutStats = computed(() =>
    getStatsBelowOneForLoadout(this.heroPreview(), this.weapons(), this.pendingWeaponIds()),
  );
  loadoutError = computed(() =>
    this.invalidLoadoutStats().length > 0
      ? getWeaponChangeErrorMessage(this.invalidLoadoutStats())
      : null,
  );
  hasChangedStats = computed(() => {
    const initial = this.initialStats();
    const current = this.heroModel();
    return (
      !!initial &&
      (initial.pv !== current.pv ||
        initial.degats !== current.degats ||
        initial.attaque !== current.attaque ||
        initial.esquive !== current.esquive)
    );
  });
  requiresLoadoutValidation = computed(
    () => this.hasChangedStats() || this.pendingWeaponIds().length > 0,
  );
  canSave = computed(
    () =>
      this.hasValidAllocation() &&
      this.missingPendingWeaponIds().length === 0 &&
      (this.pendingWeaponIds().length === 0 || this.weaponsLoaded()) &&
      (!this.weaponsLoaded() || this.invalidLoadoutStats().length === 0),
  );
  heroForm = form(
    this.heroModel,
    schema((path) => {
      required(path.name, { message: 'Le nom du héros est obligatoire.' });
      min(path.pv, 1, { message: 'Chaque caractéristique doit être au moins égale à 1.' });
      min(path.degats, 1, { message: 'Chaque caractéristique doit être au moins égale à 1.' });
      min(path.attaque, 1, { message: 'Chaque caractéristique doit être au moins égale à 1.' });
      min(path.esquive, 1, { message: 'Chaque caractéristique doit être au moins égale à 1.' });
    }),
  );

  ngOnInit(): void {
    this.weaponService
      .getWeapons(false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (weapons) => {
          this.weapons.set(weapons);
          this.weaponsLoaded.set(true);
          this.weaponLoadError.set(false);
          const heroId = this.heroId();
          if (heroId) {
            const equippedIds = new Set(
              weapons
                .filter((weapon) => weapon.equippedHeroIds.includes(heroId))
                .map((weapon) => weapon.id),
            );
            this.pendingWeaponIds.update((ids) => ids.filter((id) => !equippedIds.has(id)));
          }
        },
        error: () => {
          this.weapons.set([]);
          this.weaponsLoaded.set(false);
          this.weaponLoadError.set(true);
        },
      });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const returnTo = params.get('returnTo');
      // Seules les pages d'origine prévues sont acceptées; toute autre valeur revient à la liste.
      this.returnTo.set(returnTo === 'dashboard' || returnTo === 'detail' ? returnTo : null);
    });

    // L'absence d'ID indique la création; un ID déclenche la lecture temps réel avant d'afficher le formulaire.
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');
          this.heroId.set(id);
          this.isLoading.set(id !== null);
          this.heroModel.set({
            name: '',
            favori: false,
            pv: 10,
            degats: 10,
            attaque: 10,
            esquive: 10,
          });
          this.initialStats.set(id ? { pv: 10, degats: 10, attaque: 10, esquive: 10 } : null);
          this.pendingWeaponIds.set([]);

          return id
            ? this.heroService.getHero(id).pipe(
                // L'écoute Firestore reste ouverte; le formulaire peut s'afficher dès le premier instantané.
                tap(() => this.isLoading.set(false)),
                catchError(() => {
                  this.messageService.add('Impossible de charger ce héros.');
                  return of(undefined);
                }),
                finalize(() => this.isLoading.set(false)),
              )
            : of(undefined);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((hero) => {
        if (this.heroId() && !hero) {
          return;
        }

        if (hero) {
          this.heroModel.set({
            name: hero.name,
            favori: hero.favori,
            pv: hero.pv,
            degats: hero.degats,
            attaque: hero.attaque,
            esquive: hero.esquive,
          });
          this.initialStats.set({
            pv: hero.pv,
            degats: hero.degats,
            attaque: hero.attaque,
            esquive: hero.esquive,
          });
        }
      });
  }

  async saveHero(): Promise<void> {
    const name = this.heroModel().name.trim();
    if (!name || this.isSaving()) {
      if (!name) {
        this.messageService.add('Saisissez un nom pour le héros.');
      }
      return;
    }

    const { pv, degats, attaque, esquive } = this.heroModel();
    if (!this.hasValidAllocation()) {
      this.messageService.add(
        'Les caractéristiques doivent être au moins à 1 et leur somme ne peut pas dépasser 40.',
      );
      return;
    }
    if (this.pendingWeaponIds().length > 0 && !this.weaponsLoaded()) {
      this.messageService.add('Les armes doivent être chargées pour valider la sélection.');
      return;
    }
    if (this.weaponsLoaded() && this.invalidLoadoutStats().length > 0) {
      this.updateError.set(this.loadoutError());
      this.updateErrorStats.set(this.invalidLoadoutStats());
      return;
    }

    this.isSaving.set(true);
    this.updateError.set(null);
    this.updateErrorStats.set([]);
    try {
      const hero = { name, favori: this.heroModel().favori, pv, degats, attaque, esquive };
      const id = this.heroId();
      if (id) {
        await this.heroService.updateHero({ id, ...hero }, this.pendingWeaponIds());
      } else {
        await this.heroService.createHero(hero, this.pendingWeaponIds());
      }
    } catch (error) {
      if (error instanceof InvalidHeroWeaponChangeError) {
        this.updateError.set(error.message);
        this.updateErrorStats.set(error.invalidStats);
      } else if (
        error instanceof MissingWeaponError ||
        error instanceof WeaponAssociationLimitError
      ) {
        this.updateError.set(error.message);
        this.updateErrorStats.set([]);
      } else {
        this.messageService.add(
          `Impossible de ${this.isEditing() ? 'modifier' : 'créer'} le héros. Vérifiez la connexion et les règles Firestore.`,
        );
      }
      this.isSaving.set(false);
      return;
    }

    this.messageService.add(`Le héros a été ${this.isEditing() ? 'modifié' : 'créé'} avec succès.`);
    await this.router.navigate(this.cancelRoute());
  }

  clearUpdateError(): void {
    this.updateError.set(null);
    this.updateErrorStats.set([]);
  }

  setPendingWeaponIds(weaponIds: string[]): void {
    this.pendingWeaponIds.set(weaponIds);
    this.clearUpdateError();
  }
}
