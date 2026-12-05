import { Knex } from 'knex';

const ProjectsTable = 'projects';
const OrganizationDesignsTable = 'organization_designs';

export async function up(knex: Knex): Promise<void> {
    await knex.raw("SET LOCAL lock_timeout = '60s'");
    if (!(await knex.schema.hasColumn(ProjectsTable, 'brand'))) {
        await knex.schema.alterTable(ProjectsTable, (table) => {
            table.jsonb('brand').nullable();
        });
    }
    if (!(await knex.schema.hasColumn(ProjectsTable, 'default_design_uuid'))) {
        await knex.schema.alterTable(ProjectsTable, (table) => {
            table
                .uuid('default_design_uuid')
                .nullable()
                .references('design_uuid')
                .inTable(OrganizationDesignsTable)
                .onDelete('SET NULL')
                .index('projects_default_design_uuid_index');
        });
    }
}

export async function down(knex: Knex): Promise<void> {
    await knex.raw("SET LOCAL lock_timeout = '60s'");
    if (await knex.schema.hasColumn(ProjectsTable, 'default_design_uuid')) {
        await knex.schema.alterTable(ProjectsTable, (table) => {
            table.dropColumn('default_design_uuid');
        });
    }
    if (await knex.schema.hasColumn(ProjectsTable, 'brand')) {
        await knex.schema.alterTable(ProjectsTable, (table) => {
            table.dropColumn('brand');
        });
    }
}
