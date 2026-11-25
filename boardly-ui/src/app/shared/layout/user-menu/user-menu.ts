import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

const THEME_KEY = 'boardly_theme';

@Component({
  imports: [RouterLink],
  selector: 'app-user-menu',
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.css',
})
export class UserMenu {
  protected readonly auth = inject(AuthService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly menuOpen = signal(false);
  protected readonly isDarkTheme = signal(this.readTheme());
  protected readonly initials = computed(() => {
    const words = this.auth.user()?.name.trim().split(/\s+/).filter(Boolean) ?? [];
    if (words.length > 1) {
      return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
    }
    return words[0]?.slice(0, 2).toUpperCase() || '?';
  });

  constructor() {
    this.applyTheme(this.isDarkTheme());
  }

  @HostListener('document:click', ['$event'])
  protected closeOnOutsideClick(event: MouseEvent): void {
    if (
      event.target instanceof Node &&
      !this.elementRef.nativeElement.contains(event.target)
    ) {
      this.menuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.menuOpen.set(false);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected toggleTheme(): void {
    const isDark = !this.isDarkTheme();
    this.isDarkTheme.set(isDark);
    this.applyTheme(isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // The selected theme remains active until the page is reloaded.
    }
  }

  private readTheme(): boolean {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  }

  private applyTheme(isDark: boolean): void {
    document.documentElement.dataset['theme'] = isDark ? 'dark' : 'light';
  }
}
