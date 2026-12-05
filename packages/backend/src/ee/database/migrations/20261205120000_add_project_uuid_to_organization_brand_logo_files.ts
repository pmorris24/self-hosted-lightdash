import { type Knex } from 'knex';

const OrganizationBrandLogoFilesTable = 'organization_brand_logo_files';

export async function up(knex: Knex): Promise<void> {
    await knex.raw("SET LOCAL lock_timeout = '60s'");
    if (
        !(await knex.schema.hasColumn(
            OrganizationBrandLogoFilesTable,
            'project_uuid',
        ))
    ) {
        // null: an organization logo; set: a logo private to that project
        await knex.schema.alterTable(
            OrganizationBrandLogoFilesTable,
            (table) => {
                table
                    .uuid('project_uuid')
                    .nullable()
                    .references('project_uuid')
                    .inTable('projects')
                    .onDelete('CASCADE')
                    .index();
            },
        );
    }
}

export async function down(knex: Knex): Promise<void> {
    await knex.raw("SET LOCAL lock_timeout = '60s'");
    if (
        await knex.schema.hasColumn(
            OrganizationBrandLogoFilesTable,
            'project_uuid',
        )
    ) {
        // project logos are unreachable without the column
        await knex(OrganizationBrandLogoFilesTable)
            .whereNotNull('project_uuid')
            .delete();
        await knex.schema.alterTable(
            OrganizationBrandLogoFilesTable,
            (table) => {
                table.dropColumn('project_uuid');
            },
        );
    }
}
