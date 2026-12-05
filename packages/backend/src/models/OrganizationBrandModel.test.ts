import knex from 'knex';
import { getTracker, MockClient, type Tracker } from 'knex-mock-client';
import { OrganizationBrandModel } from './OrganizationBrandModel';

describe('OrganizationBrandModel logo scope', () => {
    const database = knex({ client: MockClient, dialect: 'pg' });
    const model = new OrganizationBrandModel(database);
    let tracker: Tracker;

    beforeAll(() => {
        tracker = getTracker();
    });
    afterEach(() => tracker.reset());

    it('reads an organization logo only when it belongs to no project', async () => {
        tracker.on.select('organization_brand_logo_files').response([]);
        await model.findBrandLogoFile('org-1', {
            logoFileUuid: 'logo-1',
            projectUuid: null,
        });
        expect(tracker.history.select[0].sql).toContain(
            '"project_uuid" is null',
        );
    });

    it('reads a project logo only for its project', async () => {
        tracker.on.select('organization_brand_logo_files').response([]);
        await model.findBrandLogoFile('org-1', {
            logoFileUuid: 'logo-1',
            projectUuid: 'project-1',
        });
        expect(tracker.history.select[0].sql).toMatch(/"project_uuid" = \$\d/);
        expect(tracker.history.select[0].bindings).toContain('project-1');
    });

    it('reads a logo from any organization for public serving', async () => {
        tracker.on.select('organization_brand_logo_files').response([]);
        await model.findBrandLogoFile(null, {
            logoFileUuid: 'logo-1',
            projectUuid: 'project-1',
        });
        expect(tracker.history.select[0].sql).not.toContain(
            'organization_uuid',
        );
        expect(tracker.history.select[0].bindings).toContain('logo-1');
    });

    it('cleans up unused logos in one scope', async () => {
        tracker.on.delete('organization_brand_logo_files').response(0);
        await model.deleteUnusedBrandLogoFiles('org-1', ['keep']);
        await model.deleteUnusedBrandLogoFiles('org-1', ['keep'], 'project-1');
        const [orgScope, projectScope] = tracker.history.delete;
        expect(orgScope.sql).toContain('"project_uuid" is null');
        expect(projectScope.sql).toMatch(/"project_uuid" = \$\d/);
        expect(projectScope.bindings).toContain('project-1');
    });
});
