import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withDisabledInitialNavigation } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SardanapalNg, SardanapalNgBackHandler } from '../../public-api';

@Component({ selector: 'app-back-home', template: 'home' })
class BackHomeComponent {}

@Component({ selector: 'app-back-page', template: 'page' })
class BackPageComponent {}

class BackTestKit {
  static configure(): { router: Router; handler: SardanapalNgBackHandler } {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: '', component: BackHomeComponent },
            { path: 'a', component: BackPageComponent },
            { path: 'b', component: BackPageComponent },
          ],
          withDisabledInitialNavigation(),
        ),
        SardanapalNg.providers({
          apiBaseUrl: 'http://localhost:5000',
          errorToasts: false,
          direction: { target: null },
        }),
      ],
    });
    return { router: TestBed.inject(Router), handler: TestBed.inject(SardanapalNgBackHandler) };
  }
}

describe('SardanapalNgBackHandler', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('pushes each navigation and pops one page per back', async () => {
    const { router, handler } = BackTestKit.configure();
    await router.navigateByUrl('/');
    await router.navigateByUrl('/a');
    await router.navigateByUrl('/b');

    expect(handler.canGoBack()).toBe(true);
    expect(handler.peekBack()).toBe('/a');

    expect(handler.back()).toBe(true);
    await vi.waitFor(() => expect(router.url).toBe('/a'));
    expect(handler.peekBack()).toBe('/');

    expect(handler.back()).toBe(true);
    await vi.waitFor(() => expect(router.url).toBe('/'));
    expect(handler.canGoBack()).toBe(false);

    expect(handler.back()).toBe(false);
    expect(router.url).toBe('/');
  });

  it('does not push a repeated url', async () => {
    const { router, handler } = BackTestKit.configure();
    await router.navigateByUrl('/');
    await router.navigateByUrl('/a');
    await router.navigateByUrl('/a'); // the same url twice in a row is one entry

    expect(handler.peekBack()).toBe('/');
    expect(handler.back()).toBe(true);
    await vi.waitFor(() => expect(router.url).toBe('/'));
  });

  it('starts with nowhere to go', async () => {
    const { router, handler } = BackTestKit.configure();
    await router.navigateByUrl('/');

    expect(handler.canGoBack()).toBe(false);
    expect(handler.peekBack()).toBeNull();
    expect(handler.back()).toBe(false);
    expect(router.url).toBe('/');
  });

  it('is started by the providers', async () => {
    BackTestKit.configure();
    const first = TestBed.inject(SardanapalNgBackHandler);

    expect(first).toBeDefined();
    expect(first).toBe(TestBed.inject(SardanapalNgBackHandler));
  });
});
