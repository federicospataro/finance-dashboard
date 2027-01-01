import { Injectable, signal } from '@angular/core';

/**
 * Reactive viewport helper.
 * `isMobile` is true below 768px: components use it to switch between the
 * desktop and the compact mobile presentation (e.g. transactions table → cards).
 */
@Injectable({ providedIn: 'root' })
export class ViewportService {
  private readonly query = window.matchMedia('(max-width: 767px)');

  readonly isMobile = signal(this.query.matches);

  constructor() {
    this.query.addEventListener('change', (e) => this.isMobile.set(e.matches));
  }
}
