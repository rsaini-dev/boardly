import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import dataSource from './data-source';
import { User } from '../modules/users/user.entity';
import { Project } from '../modules/projects/project.entity';
import { ProjectMember } from '../modules/projects/project-members/project-member.entity';
import { ProjectRole } from '../modules/projects/project-role.enum';
import { Issue } from '../modules/issues/issue.entity';
import { IssuePriority, IssueStatus, IssueType } from '../modules/issues/issues.enum';
import { Label } from '../modules/labels/label.entity';
import { Comment } from '../modules/comments/comment.entity';

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database');
  }

  await dataSource.initialize();

  await dataSource.transaction(async (em) => {
    // Start clean so the script can be run repeatedly
    await em.query(
      'TRUNCATE TABLE issue_labels, comments, issues, labels, project_members, projects, users RESTART IDENTITY CASCADE',
    );

    const passwordHash = await bcrypt.hash('Password123!', 10);

    const [alice, bob, carol] = await em.save(User, [
      { email: 'alice@boardly.dev', name: 'Alice Admin', passwordHash },
      { email: 'bob@boardly.dev', name: 'Bob Member', passwordHash },
      { email: 'carol@boardly.dev', name: 'Carol Viewer', passwordHash },
    ]);

    const project = await em.save(Project, {
      name: 'Boardly Demo',
      key: 'BRD',
      description: 'Sample project used for development',
      ownerId: alice.id,
    });

    await em.save(ProjectMember, [
      { userId: alice.id, projectId: project.id, role: ProjectRole.ADMIN },
      { userId: bob.id, projectId: project.id, role: ProjectRole.MEMBER },
      { userId: carol.id, projectId: project.id, role: ProjectRole.VIEWER },
    ]);

    const [bugLabel, featureLabel, techDebtLabel] = await em.save(Label, [
      { projectId: project.id, name: 'bug' },
      { projectId: project.id, name: 'feature' },
      { projectId: project.id, name: 'tech-debt' },
    ]);

    const issueData = [
      { title: 'Set up repository and CI', type: IssueType.TASK, status: IssueStatus.DONE, priority: IssuePriority.MEDIUM, assignee: alice, labels: [techDebtLabel] },
      { title: 'Design database schema', type: IssueType.STORY, status: IssueStatus.DONE, priority: IssuePriority.HIGH, assignee: alice, labels: [] },
      { title: 'User registration and login', type: IssueType.STORY, status: IssueStatus.IN_PROGRESS, priority: IssuePriority.HIGH, assignee: bob, labels: [featureLabel] },
      { title: 'Login fails with uppercase email', type: IssueType.BUG, status: IssueStatus.TODO, priority: IssuePriority.CRITICAL, assignee: bob, labels: [bugLabel] },
      { title: 'Kanban board drag and drop', type: IssueType.STORY, status: IssueStatus.TODO, priority: IssuePriority.HIGH, assignee: null, labels: [featureLabel] },
      { title: 'Add pagination to issue list', type: IssueType.TASK, status: IssueStatus.TODO, priority: IssuePriority.MEDIUM, assignee: null, labels: [] },
      { title: 'Comments on issues', type: IssueType.STORY, status: IssueStatus.IN_REVIEW, priority: IssuePriority.MEDIUM, assignee: bob, labels: [featureLabel] },
      { title: 'Board crashes on empty column', type: IssueType.BUG, status: IssueStatus.IN_PROGRESS, priority: IssuePriority.HIGH, assignee: alice, labels: [bugLabel] },
      { title: 'Refactor error handling', type: IssueType.TASK, status: IssueStatus.TODO, priority: IssuePriority.LOW, assignee: null, labels: [techDebtLabel] },
      { title: 'Write unit tests for key generation', type: IssueType.TASK, status: IssueStatus.TODO, priority: IssuePriority.MEDIUM, assignee: null, labels: [] },
    ];

    const issues: Issue[] = [];
    let number = 0;

    for (const data of issueData) {
      number++;
      const issue = await em.save(Issue, {
        projectId: project.id,
        number,
        title: data.title,
        description: `Details for: ${data.title}`,
        type: data.type,
        status: data.status,
        priority: data.priority,
        assigneeId: data.assignee?.id ?? null,
        reporterId: alice.id,
        position: number * 1000,
        labels: data.labels,
      });
      issues.push(issue);
    }

    // Keep the project's counter in sync with the highest issue number
    await em.update(Project, project.id, { issueCounter: number });

    await em.save(Comment, [
      { issueId: issues[2].id, authorId: alice.id, body: 'Please use bcrypt and hash the refresh tokens too.' },
      { issueId: issues[2].id, authorId: bob.id, body: 'On it. Access token first, refresh tokens next week.' },
      { issueId: issues[3].id, authorId: carol.id, body: 'I can reproduce this on Chrome and Firefox.' },
    ]);

    console.log(`Seeded 3 users, 1 project, ${issues.length} issues.`);
    console.log('Login with alice@boardly.dev / Password123!');
  });
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (dataSource.isInitialized) await dataSource.destroy();
  });