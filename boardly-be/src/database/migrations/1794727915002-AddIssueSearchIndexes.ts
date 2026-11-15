import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIssueSearchIndexes1794727915002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await queryRunner.query(
      `CREATE INDEX idx_issues_title_trgm ON issues USING gin (title gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_issues_description_trgm ON issues USING gin (description gin_trgm_ops)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX idx_issues_description_trgm`);
    await queryRunner.query(`DROP INDEX idx_issues_title_trgm`);
    // The extension is left in place on purpose: something else might use it
  }
}
