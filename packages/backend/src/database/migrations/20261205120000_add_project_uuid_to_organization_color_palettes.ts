import { type Knex } from 'knex';

const OrganizationColorPalettesTable = 'organization_color_palettes';

export async function up(knex: Knex): Promise<void> {
    await knex.raw("SET LOCAL lock_timeout = '60s'");
    if (
        !(await knex.schema.hasColumn(
            OrganizationColorPalettesTable,
            'project_uuid',
        ))
    ) {
        // null: an organization palette; set: a project brand palette
        await knex.schema.alterTable(
            OrganizationColorPalettesTable,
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
            OrganizationColorPalettesTable,
            'project_uuid',
        )
    ) {
        // project palettes become organization palettes again
        await knex.schema.alterTable(
            OrganizationColorPalettesTable,
            (table) => {
                table.dropColumn('project_uuid');
            },
        );
    }
}
