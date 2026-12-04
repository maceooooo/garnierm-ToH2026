import { Observable, Subscription, timer } from 'rxjs';

/**
 * Révèle progressivement le premier instantané, puis transmet les suivants immédiatement.
 *
 * Les instantanés reçus pendant la révélation actualisent les éléments déjà visibles sans
 * interrompre le rythme d'apparition des éléments qui restent.
 *
 * @param snapshots Flux temps réel de listes déjà triées et validées.
 * @param intervalMs Délai entre deux éléments de la première liste.
 * @param onInitialListRevealed Appelé après la révélation complète du premier instantané.
 * @returns Une liste partielle par élément initial, puis chaque instantané complet suivant.
 */
export function revealInitialList<T>(
  snapshots: Observable<T[]>,
  intervalMs = 200,
  onInitialListRevealed?: () => void,
): Observable<T[]> {
  return new Observable<T[]>((subscriber) => {
    let hasInitialSnapshot = false;
    let isRevealing = true;
    let sourceCompleted = false;
    let latestItems: T[] = [];
    let revealedCount = 0;
    let animationSubscription: Subscription | undefined;
    let sourceSubscription: Subscription | undefined;

    const finishInitialReveal = (): void => {
      if (!isRevealing) {
        return;
      }

      isRevealing = false;
      animationSubscription?.unsubscribe();
      onInitialListRevealed?.();
      if (sourceCompleted) {
        subscriber.complete();
      }
    };

    const revealNextItem = (): void => {
      if (!isRevealing || subscriber.closed) {
        return;
      }

      revealedCount = Math.min(revealedCount + 1, latestItems.length);
      subscriber.next(latestItems.slice(0, revealedCount));
      if (revealedCount >= latestItems.length) {
        finishInitialReveal();
      }
    };

    sourceSubscription = snapshots.subscribe({
      next: (items) => {
        latestItems = items;
        if (!hasInitialSnapshot) {
          hasInitialSnapshot = true;
          if (items.length === 0) {
            subscriber.next([]);
            finishInitialReveal();
            return;
          }

          revealedCount = 1;
          subscriber.next(items.slice(0, revealedCount));
          if (revealedCount >= items.length) {
            finishInitialReveal();
          } else {
            animationSubscription = timer(intervalMs, intervalMs).subscribe(revealNextItem);
          }
          return;
        }

        if (!isRevealing) {
          subscriber.next(items);
          return;
        }

        if (items.length === 0 || revealedCount >= items.length) {
          revealedCount = items.length;
          subscriber.next(items);
          finishInitialReveal();
          return;
        }

        subscriber.next(items.slice(0, revealedCount));
      },
      error: (error: unknown) => subscriber.error(error),
      complete: () => {
        sourceCompleted = true;
        if (!isRevealing) {
          subscriber.complete();
        }
      },
    });

    return () => {
      sourceSubscription?.unsubscribe();
      animationSubscription?.unsubscribe();
    };
  });
}
