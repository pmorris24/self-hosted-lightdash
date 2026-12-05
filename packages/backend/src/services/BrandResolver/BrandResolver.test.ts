import type {
    OrganizationBrand,
    ProjectBrand,
    ProjectSummary,
} from '@lightdash/common';
import { BrandResolver } from './BrandResolver';

const projectUuid = 'd3c0ffee-1111-4000-8000-000000000001';
const organizationUuid = 'org-uuid';
const logoFileUuid = '11111111-2222-3333-4444-555555555555';

const baseBrand = {
    domain: 'example.com',
    description: null,
    fonts: [],
    updatedAt: new Date(),
};

const projectBrand: ProjectBrand = {
    ...baseBrand,
    projectUuid,
    name: 'Project Co',
    logos: [
        {
            type: 'symbol',
            theme: 'dark',
            url: 'https://cdn.example.com/project.svg',
            format: 'svg',
        },
    ],
    colors: [{ hex: '#ff0000', type: 'accent', brightness: null }],
};

const organizationBrand: OrganizationBrand = {
    ...baseBrand,
    organizationUuid,
    name: 'Org Co',
    logos: [
        {
            type: 'symbol',
            theme: 'dark',
            url: `/api/v1/org/brand/logos/${logoFileUuid}`,
            format: 'png',
        },
    ],
    colors: [{ hex: '#00ff00', type: 'brand', brightness: null }],
};

const setup = ({
    project = null,
    organization,
    licensed = true,
    siteUrl = 'http://localhost:3000',
}: {
    project?: ProjectBrand | null;
    organization?: OrganizationBrand;
    licensed?: boolean;
    siteUrl?: string;
}) => {
    const organizationBrandModel = {
        findBrand: vi.fn(async () => organization),
        findBrandLogoFile: vi.fn(async () => ({
            content_type: 'image/png',
            data: Buffer.from('png'),
        })),
    };
    const resolver = new BrandResolver({
        lightdashConfig: { siteUrl },
        projectModel: {
            getSummary: vi.fn(
                async () =>
                    ({ organizationUuid, projectUuid }) as ProjectSummary,
            ),
            findBrand: vi.fn(async () => project),
        },
        organizationBrandModel,
        licenseService: {
            getLicenseStatus: () => ({
                hasLicenseKey: licensed,
                valid: licensed,
            }),
        },
    });
    return { resolver, organizationBrandModel };
};

describe('BrandResolver.forProject', () => {
    it('uses the project brand over the organization brand', async () => {
        const { resolver, organizationBrandModel } = setup({
            project: projectBrand,
            organization: organizationBrand,
        });
        await expect(resolver.forProject(projectUuid)).resolves.toEqual({
            name: 'Project Co',
            logoUrl: 'https://cdn.example.com/project.svg',
            accentColor: '#ff0000',
            logoFile: null,
        });
        expect(organizationBrandModel.findBrandLogoFile).not.toHaveBeenCalled();
    });

    it('falls back to the organization brand per field and loads its uploaded logo', async () => {
        const { resolver, organizationBrandModel } = setup({
            project: { ...projectBrand, logos: [], colors: [] },
            organization: organizationBrand,
        });
        await expect(resolver.forProject(projectUuid)).resolves.toEqual({
            name: 'Project Co',
            logoUrl: `/api/v1/org/brand/logos/${logoFileUuid}`,
            accentColor: '#00ff00',
            logoFile: { contentType: 'image/png', data: Buffer.from('png') },
        });
        expect(organizationBrandModel.findBrandLogoFile).toHaveBeenCalledWith(
            organizationUuid,
            { logoFileUuid, projectUuid: null },
        );
    });

    it('serves an uploaded logo by absolute URL without bytes on an https site', async () => {
        const { resolver } = setup({
            organization: organizationBrand,
            siteUrl: 'https://analytics.example.com/',
        });
        await expect(resolver.forProject(projectUuid)).resolves.toEqual({
            name: 'Org Co',
            logoUrl: `https://analytics.example.com/api/v1/org/brand/logos/${logoFileUuid}`,
            accentColor: '#00ff00',
            logoFile: null,
        });
    });

    it('drops an uploaded logo whose file is gone', async () => {
        const { resolver, organizationBrandModel } = setup({
            organization: organizationBrand,
            siteUrl: 'https://analytics.example.com',
        });
        organizationBrandModel.findBrandLogoFile.mockResolvedValueOnce(
            undefined as never,
        );
        const resolved = await resolver.forProject(projectUuid);
        expect(resolved?.logoUrl).toBeNull();
    });

    it('loads a project-scoped uploaded logo within its project', async () => {
        const projectLogoFileUuid = 'a1b2c3d4-0000-4000-8000-000000000002';
        const { resolver, organizationBrandModel } = setup({
            project: {
                ...projectBrand,
                logos: [
                    {
                        type: 'symbol',
                        theme: 'dark',
                        url: `/api/v1/projects/${projectUuid}/brand/logos/${projectLogoFileUuid}`,
                        format: 'png',
                    },
                ],
            },
        });
        const resolved = await resolver.forProject(projectUuid);
        expect(resolved?.logoFile).toEqual({
            contentType: 'image/png',
            data: Buffer.from('png'),
        });
        expect(organizationBrandModel.findBrandLogoFile).toHaveBeenCalledWith(
            organizationUuid,
            { logoFileUuid: projectLogoFileUuid, projectUuid },
        );
    });

    it('returns null when neither the project nor the organization has a brand', async () => {
        const { resolver } = setup({});
        await expect(resolver.forProject(projectUuid)).resolves.toBeNull();
    });

    it('returns null without a valid license', async () => {
        const { resolver } = setup({
            project: projectBrand,
            licensed: false,
        });
        await expect(resolver.forProject(projectUuid)).resolves.toBeNull();
    });
});
