import { MigrationInterface, QueryRunner } from "typeorm";

export class AddActivityLogs1794732607928 implements MigrationInterface {
    name = 'AddActivityLogs1794732607928'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."idx_issues_title_trgm"`);
        await queryRunner.query(`DROP INDEX "public"."idx_issues_description_trgm"`);
        await queryRunner.query(`CREATE TABLE "activity_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "project_id" uuid NOT NULL, "issue_id" uuid, "issue_number" integer, "actor_id" uuid NOT NULL, "action" character varying(50) NOT NULL, "meta" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f25287b6140c5ba18d38776a796" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_28ce332800b07d97998244edd4" ON "activity_logs"  ("issue_id", "created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_0adcd018824a041e0f0becab44" ON "activity_logs"  ("project_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "activity_logs" ADD CONSTRAINT "FK_3baa1aae6f896f72eafbdd057e9" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "activity_logs" ADD CONSTRAINT "FK_95559b42765291b930129dfa39a" FOREIGN KEY ("issue_id") REFERENCES "issues"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "activity_logs" ADD CONSTRAINT "FK_d4a993f3a163eca3d27ffee1361" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "activity_logs" DROP CONSTRAINT "FK_d4a993f3a163eca3d27ffee1361"`);
        await queryRunner.query(`ALTER TABLE "activity_logs" DROP CONSTRAINT "FK_95559b42765291b930129dfa39a"`);
        await queryRunner.query(`ALTER TABLE "activity_logs" DROP CONSTRAINT "FK_3baa1aae6f896f72eafbdd057e9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0adcd018824a041e0f0becab44"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_28ce332800b07d97998244edd4"`);
        await queryRunner.query(`DROP TABLE "activity_logs"`);
        await queryRunner.query(`CREATE INDEX "idx_issues_description_trgm" ON "issues" USING gin ("description") `);
        await queryRunner.query(`CREATE INDEX "idx_issues_title_trgm" ON "issues" USING gin ("title") `);
    }

}
