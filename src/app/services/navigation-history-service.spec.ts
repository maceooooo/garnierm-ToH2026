import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NavigationHistoryService } from './navigation-history-service';

@Component({ template: '' })
class NavigationTestPage {}

describe('NavigationHistoryService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'dashboard', component: NavigationTestPage },
          { path: 'detail/:id', component: NavigationTestPage },
          { path: 'heroes/:id/edit', component: NavigationTestPage },
          { path: 'weapons', component: NavigationTestPage },
          { path: 'weapon-detail', component: NavigationTestPage },
        ]),
      ],
    });
  });

  it('should return to the exact previous internal page', async () => {
    const navigationHistory = TestBed.inject(NavigationHistoryService);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/detail/hero-a1', NavigationTestPage);
    await harness.navigateByUrl('/weapon-detail', NavigationTestPage);
    await navigationHistory.goBack('/weapons');

    expect(TestBed.inject(Router).url).toBe('/detail/hero-a1');
  });

  it('should skip hero edit and the repeated detail after saving an edit', async () => {
    const navigationHistory = TestBed.inject(NavigationHistoryService);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/dashboard', NavigationTestPage);
    await harness.navigateByUrl('/detail/hero-a1', NavigationTestPage);
    await harness.navigateByUrl('/heroes/hero-a1/edit?returnTo=detail', NavigationTestPage);
    await harness.navigateByUrl('/detail/hero-a1', NavigationTestPage);
    await navigationHistory.goBack('/heroes');

    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });

  it('should use the in-app fallback when no internal page was visited first', async () => {
    const navigationHistory = TestBed.inject(NavigationHistoryService);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/weapon-detail', NavigationTestPage);
    await navigationHistory.goBack('/weapons');

    expect(TestBed.inject(Router).url).toBe('/weapons');
  });
});
