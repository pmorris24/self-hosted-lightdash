import knex, { Knex } from 'knex';
import { getTracker, MockClient, Tracker } from 'knex-mock-client';
import { lightdashConfigMock } from '../config/lightdashConfig.mock';
import { OrganizationColorPaletteTableName } from '../database/entities/organizationColorPalettes';
import { OrganizationTableName } from '../database/entities/organizations';
import { AiOrganizationSettingsTableName } from '../ee/database/entities/ai';
import { OrganizationModel } from './OrganizationModel';

const org = {
    organization_uuid: '00000000-0000-4000-8000-000000000001',
    organization_name: 'New organization',
    created_at: new Date(),
};

describe('OrganizationModel', () => {
    let database: Knex;
    let tracker: Tracker;

    beforeEach(() => {
        database = knex({ client: MockClient }); // pg dialect mock recurses on nested transactions
        tracker = getTracker();
    });

    afterEach(async () => {
        tracker.reset();
        await database.destroy();
    });

    it('creates organizations without AI tables on non-enterprise installations', async () => {
        const model = new OrganizationModel(database, {
            ...lightdashConfigMock,
            license: { ...lightdashConfigMock.license, licenseKey: null },
        });
        tracker.on.insert(OrganizationTableName).response([org]);
        tracker.on.insert(OrganizationColorPaletteTableName).response([]);

        await expect(
            model.create({ name: org.organization_name }),
        ).resolves.toMatchObject({
            organizationUuid: org.organization_uuid,
        });
        expect(
            tracker.history.insert.some((q) =>
                q.sql.includes(AiOrganizationSettingsTableName),
            ),
        ).toBe(false);
    });

    describe('project brand palettes', () => {
        const model = () =>
            new OrganizationModel(database, lightdashConfigMock);
        const palette = {
            color_palette_uuid: 'pal-1',
            organization_uuid: org.organization_uuid,
            project_uuid: 'project-1',
            name: 'Acme',
            colors: [],
            dark_colors: null,
            created_at: new Date(),
        };

        it('leaves project palettes out of the organization list', async () => {
            tracker.on.select(OrganizationColorPaletteTableName).response([]);
            tracker.on.select(OrganizationTableName).response([org]);
            await model().getColorPalettes(org.organization_uuid);
            expect(tracker.history.select[0].sql).toContain(
                '"project_uuid" is null',
            );
        });

        it('finds a project palette only for its project', async () => {
            tracker.on.select(OrganizationColorPaletteTableName).response([]);
            await model().findColorPalette(org.organization_uuid, 'pal-1');
            await model().findColorPalette(
                org.organization_uuid,
                'pal-1',
                'project-1',
            );
            const [orgScope, projectScope] = tracker.history.select;
            expect(orgScope.sql).toContain('"project_uuid" is null');
            expect(orgScope.sql).not.toContain('or "project_uuid" = ');
            expect(projectScope.sql).toContain(
                '("project_uuid" is null or "project_uuid" = ?)',
            );
            expect(projectScope.bindings).toContain('project-1');
        });

        it('stores the project on a project brand palette', async () => {
            tracker.on
                .insert(OrganizationColorPaletteTableName)
                .response([palette]);
            await model().createColorPalette(
                org.organization_uuid,
                { name: 'Acme', colors: [] },
                'project-1',
            );
            expect(tracker.history.insert[0].bindings).toContain('project-1');
        });
    });
});
