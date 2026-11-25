import { WritableSignal, signal } from '@angular/core';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthUser } from '../../../core/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { UserMenu } from './user-menu';

@Component({ template: '' })
class ProfileRouteStub {}

describe('UserMenu', () => {
  let fixture: ComponentFixture<UserMenu>;
  let isLoggedIn: WritableSignal<boolean>;
  let user: WritableSignal<AuthUser | null>;

  beforeEach(async () => {
    localStorage.removeItem('boardly_theme');
    isLoggedIn = signal(true);
    user = signal({ id: 'user-id', name: 'Sam Lee', email: 'sam@example.com' });

    await TestBed.configureTestingModule({
      imports: [UserMenu],
      providers: [
        provideRouter([{ path: 'profile', component: ProfileRouteStub }]),
        {
          provide: AuthService,
          useValue: { isLoggedIn, user, logout: () => undefined },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserMenu);
    fixture.detectChanges();
  });

  afterEach(() => {
    document.documentElement.dataset['theme'] = 'light';
    localStorage.removeItem('boardly_theme');
  });

  it('shows the signed-in user initials in the avatar', () => {
    expect(fixture.nativeElement.textContent).toContain('SL');
  });

  it('uses a fallback avatar when the user has not loaded yet', () => {
    user.set(null);
    fixture.detectChanges();

    const avatar: HTMLElement = fixture.nativeElement.querySelector('.profile-button');
    expect(avatar.textContent?.trim()).toBe('?');
  });

  it('closes the menu when clicking outside it', () => {
    const avatar: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-button');
    avatar.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.menu-panel')).not.toBeNull();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.menu-panel')).toBeNull();
  });

  it('keeps the menu open when clicking inside it', () => {
    const avatar: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-button');
    avatar.click();
    fixture.detectChanges();

    fixture.nativeElement
      .querySelector('.menu-panel')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.menu-panel')).not.toBeNull();
  });

  it('links the profile menu item to the profile page and closes the menu', () => {
    const avatar: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-button');
    avatar.click();
    fixture.detectChanges();

    const profileLink: HTMLAnchorElement = fixture.nativeElement.querySelector('.menu-profile');
    expect(profileLink.getAttribute('href')).toBe('/profile');

    profileLink.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.menu-panel')).toBeNull();
  });

  it('shows a Manage members item with a people icon instead of Theme', () => {
    const avatar: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-button');
    avatar.click();
    fixture.detectChanges();

    const menuAction: HTMLAnchorElement = fixture.nativeElement.querySelector(
      '.menu-action[href="/manage-members"]',
    );
    expect(menuAction.textContent).toContain('Manage members');
    expect(menuAction.querySelector('svg')).not.toBeNull();
    expect(menuAction.getAttribute('href')).toBe('/manage-members');
    expect(menuAction.textContent).not.toContain('Theme');
  });
});
