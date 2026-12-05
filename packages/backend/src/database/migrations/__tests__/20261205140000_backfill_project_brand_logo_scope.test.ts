import knex from 'knex';
import { getTracker, MockClient, type Tracker } from 'knex-mock-client';
import {
    down,
    up,
} from '../../../ee/database/migrations/20261205140000_backfill_project_brand_logo_scope';

const p1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const p2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const own = 'bbbbbbbb-0000-4000-8000-000000000001'; // only p1
const orgToo = 'bbbbbbbb-0000-4000-8000-000000000002'; // p1 and org brand
const shared = 'bbbbbbbb-0000-4000-8000-000000000003'; // p1 and p2
const orgUrl = (uuid: string) => `/api/v1/org/brand/logos/${uuid}`;
const projectUrl = (uuid: string) =>
    `/api/v1/projects/${p1}/brand/logos/${uuid}`;
const brand = (...urls: string[]) => ({
    name: 'Acme',
    logos: urls.map((url) => ({ url, type: 'symbol' })),
});

describe('backfill project brand logo scope', () => {
    const database = knex({ client: MockClient, dialect: 'pg' });
    let tracker: Tracker;

    beforeAll(() => {
        tracker = getTracker();
    });
    afterEach(() => tracker.reset());

    const mockColumn = (exists: boolean) =>
        tracker.on
            .any(({ sql }) => sql.includes('information_schema.columns'))
            .response(exists);

    it('moves logos only one project brand uses into that project and rewrites their URLs', async () => {
        mockColumn(true);
        tracker.on.select('projects').response([
            {
                project_uuid: p1,
                organization_uuid: 'org',
                brand: brand(
                    orgUrl(own),
                    orgUrl(orgToo),
                    orgUrl(shared),
                    'https://cdn.example.com/logo.png',
                ),
                organization_brand: brand(orgUrl(orgToo)),
            },
            {
                project_uuid: p2,
                organization_uuid: 'org',
                brand: brand(orgUrl(shared)),
                organization_brand: brand(orgUrl(orgToo)),
            },
        ]);
        tracker.on
            .update('organization_brand_logo_files')
            .response([{ logo_file_uuid: own }]);
        tracker.on.update('projects').response(1);

        await up(database);

        const [logoUpdate] = tracker.history.update.filter(({ sql }) =>
            sql.includes('organization_brand_logo_files'),
        );
        expect(logoUpdate.sql).toContain('"project_uuid" is null');
        expect(logoUpdate.bindings).toEqual([p1, 'org', own]);
        const projectUpdates = tracker.history.update.filter(({ sql }) =>
            sql.startsWith('update "projects"'),
        );
        expect(projectUpdates).toHaveLength(1);
        expect(projectUpdates[0].bindings[0].logos).toEqual(
            brand(
                projectUrl(own),
                orgUrl(orgToo),
                orgUrl(shared),
                'https://cdn.example.com/logo.png',
            ).logos,
        );
        expect(projectUpdates[0].bindings[1]).toBe(p1);
    });

    it('does nothing without the project_uuid column', async () => {
        mockColumn(false);
        tracker.on.any(() => true).response([]);
        await up(database);
        expect(tracker.history.select).toHaveLength(0);
        expect(tracker.history.update).toHaveLength(0);
    });

    it('moves logos uploaded before scoping back to the org on down', async () => {
        mockColumn(true);
        const scopedAt = new Date('2026-12-05T12:00:00Z');
        tracker.on
            .select('knex_migrations')
            .response({ migration_time: scopedAt });
        tracker.on
            .select('organization_brand_logo_files')
            .response([{ logo_file_uuid: own, project_uuid: p1 }]);
        tracker.on
            .select('projects')
            .response({ brand: brand(projectUrl(own), orgUrl(orgToo)) });
        tracker.on.update(() => true).response(1);

        await down(database);

        const logoSelect = tracker.history.select.find(({ sql }) =>
            sql.includes('organization_brand_logo_files'),
        );
        expect(logoSelect?.bindings).toEqual([scopedAt]);
        const [projectUpdate, logoUpdate] = tracker.history.update;
        expect(projectUpdate.bindings[0].logos).toEqual(
            brand(orgUrl(own), orgUrl(orgToo)).logos,
        );
        expect(logoUpdate.sql).toContain(
            'update "organization_brand_logo_files" set "project_uuid" = $1',
        );
        expect(logoUpdate.bindings).toEqual([null, p1, own]);
    });
});
