import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Keeps a stack of the pages the user visited, so a back button can leave one
 * page per click. Every `NavigationEnd` is pushed (a repeated url is not), and
 * `back()` drops the current page and moves to the one below it.
 *
 * Started by `SardanapalNg.providers`, it records from the router's first
 * navigation on. Bind a back button to `canGoBack` and call `back()` on click;
 * at the bottom of the stack `back()` returns `false`.
 */
@Injectable({ providedIn: 'root' })
export class SardanapalNgBackHandler {
  /** The router is optional because a host may register the providers without one. */
  private readonly router = inject(Router, { optional: true });

  /** Urls visited, oldest first. The last entry is the current page. */
  private readonly stack: string[] = [];

  /** Where the router was when the handler was created; the first navigation replaces it. */
  private readonly originUrl: string;

  /** True while `back()` is moving to the previous page, so that move is not pushed. */
  private navigatingBack = false;

  /** True while there is a page under the current one. Bind a back button's disabled state to it. */
  readonly canGoBack = signal(false);

  constructor() {
    this.originUrl = this.router?.url ?? '';
    if (!this.router) {
      return;
    }
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => this.handleNavigation(event));
  }

  /** The url `back()` goes to, or null at the bottom of the stack. */
  peekBack(): string | null {
    return this.stack.length > 1 ? this.stack[this.stack.length - 2] : null;
  }

  /** Drops the current page and moves to the one under it. False when there is nowhere to go. */
  back(): boolean {
    if (this.navigatingBack || !this.canGoBack() || !this.router) {
      return false;
    }
    const current = this.stack.pop()!;
    this.refresh();
    this.navigatingBack = true;
    void this.router.navigateByUrl(this.stack[this.stack.length - 1]).then(
      (moved) => this.settle(current, moved),
      () => this.settle(current, false),
    );
    return true;
  }

  /** Puts the page back when the move was blocked, and clears the in-flight flag. */
  private settle(current: string, moved: boolean): void {
    if (!moved) {
      this.stack.push(current);
      this.refresh();
    }
    this.navigatingBack = false;
  }

  private handleNavigation(event: NavigationEnd): void {
    if (this.navigatingBack) {
      // This is the move `back()` started. A guard may have redirected it;
      // keep the top of the stack on the page the user really landed on.
      this.navigatingBack = false;
      this.stack[this.stack.length - 1] = event.urlAfterRedirects;
      this.refresh();
      return;
    }
    if (this.stack.length === 0 && event.id > 1) {
      // The handler joined an app that had already navigated; start from where it was.
      this.push(this.originUrl);
    }
    this.push(event.urlAfterRedirects);
  }

  private push(url: string): void {
    if (this.stack[this.stack.length - 1] === url) {
      return;
    }
    this.stack.push(url);
    this.refresh();
  }

  private refresh(): void {
    this.canGoBack.set(this.stack.length > 1);
  }
}
