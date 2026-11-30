import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Service } from '@angular/core';

@Service()
export class NavigationHistoryService {
  private router = inject(Router);
  private history: string[] = [];
  private isNavigatingBack = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((event) => {
        const url = event.urlAfterRedirects;
        if (this.isNavigatingBack) {
          this.history.pop();
          this.isNavigatingBack = false;
          return;
        }

        if (this.isEditRoute(url)) {
          return;
        }

        if (this.history.at(-1) !== url) {
          this.history.push(url);
        }
      });
  }

  /**
   * Revient à la navigation interne précédente ou utilise une route de repli.
   * @param fallbackUrl Route de l'application à utiliser sans historique interne.
   * @returns Une promesse résolue avec le résultat de la navigation.
   */
  async goBack(fallbackUrl: string): Promise<boolean> {
    const previousUrl =
      this.history.length > 1 ? this.history[this.history.length - 2] : fallbackUrl;
    this.isNavigatingBack = this.history.length > 1;

    try {
      const navigated = await this.router.navigateByUrl(previousUrl);
      if (!navigated) {
        this.isNavigatingBack = false;
      }
      return navigated;
    } catch (error) {
      this.isNavigatingBack = false;
      throw error;
    }
  }

  private isEditRoute(url: string): boolean {
    return /^\/(?:heroes|weapons)\/[^/?]+\/edit(?:[?#]|$)/.test(url);
  }
}
