import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { IssuesService } from '../../../services/issue.service';
import { MemberService } from '../../../services/member.service';
import { ProjectsService } from '../../../services/project.service';
import { CreateProject } from './create-project';

describe('CreateProject', () => {
  let component: CreateProject;
  let fixture: ComponentFixture<CreateProject>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateProject],
      providers: [
        {
          provide: ProjectsService,
          useValue: { create: () => of({}), list: () => of([]) },
        },
        { provide: IssuesService, useValue: { create: () => of({}) } },
        { provide: MemberService, useValue: { list: () => of([]) } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: Location, useValue: { back: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateProject);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('switches the form when the create type changes', async () => {
    const featureButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.create-mode-option:nth-child(2)',
    );
    featureButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(featureButton.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('app-issue-create')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#issue-project')).not.toBeNull();

    const projectButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.create-mode-option:first-child',
    );
    projectButton.click();
    fixture.detectChanges();

    expect(projectButton.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('#name')).not.toBeNull();
  });
});
