import knex from 'knex';
import { getTracker, MockClient, type Tracker } from 'knex-mock-client';
import * as logoFiles from '../../../ee/database/migrations/20261205120000_add_project_uuid_to_organization_brand_logo_files';
import * as palettes from '../20261205120000_add_project_uuid_to_organization_color_palettes';

describe.each([
    ['organization_brand_logo_files', logoFiles],
    ['organization_color_palettes', palettes],
])('project_uuid on %s', (table, migration) => {
    const database = knex({ client: MockClient, dialect: 'pg' });
    let tracker: Tracker;

    beforeAll(() => {
        tracker = getTracker();
    });
    afterEach(() => tracker.reset());

    const sqlFor = async (
        run: typeof migration.up,
        columnExists: boolean,
    ): Promise<string[]> => {
        // under the mock client, hasColumn resolves to the raw response
        tracker.on
            .any(({ sql }) => sql.includes('information_schema.columns'))
            .response(columnExists);
        tracker.on.any(() => true).response([]);
        await run(database);
        return tracker.history.all.map(({ sql }) => sql);
    };

    it('adds a nullable indexed project FK that cascades', async () => {
        const sql = (await sqlFor(migration.up, false)).join('\n');
        expect(sql).toContain(
            `alter table "${table}" add column "project_uuid" uuid null`,
        );
        expect(sql).toContain(
            `foreign key ("project_uuid") references "projects" ("project_uuid") on delete CASCADE`,
        );
        expect(sql).toContain(`create index "${table}_project_uuid_index"`);
    });

    it('is a no-op when the column exists', async () => {
        const sql = await sqlFor(migration.up, true);
        expect(sql.some((q) => q.startsWith('alter table'))).toBe(false);
    });

    it('drops the column on down', async () => {
        const sql = (await sqlFor(migration.down, true)).join('\n');
        expect(sql).toContain(
            `alter table "${table}" drop column "project_uuid"`,
        );
    });
});
