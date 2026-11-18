import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: signal(true),
            user: signal({ id: 'user-id', name: 'Sam Lee', email: 'sam@example.com' }),
            logout: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows a centered search field and a create-project link for signed-in users', () => {
    const search: HTMLInputElement =
      fixture.nativeElement.querySelector('input[type="search"]');
    const createLink: HTMLAnchorElement =
      fixture.nativeElement.querySelector('.create-button');

    expect(search).not.toBeNull();
    expect(createLink.getAttribute('href')).toBe('/projects/new');
  });
});
