import { Ability } from '@casl/ability';
import {
    ForbiddenError,
    ParameterError,
    type PossibleAbilities,
    type SaveProjectBrandRequest,
} from '@lightdash/common';
import { buildAccount } from '../../auth/account/account.mock';
import { lightdashConfigMock } from '../../config/lightdashConfig.mock';
import { InstanceBrandService } from '../InstanceBrandService/InstanceBrandService';
import { LicenseService } from '../LicenseService/LicenseService';
import { OrganizationBrandService } from '../OrganizationBrandService/OrganizationBrandService';
import { ProjectService, type ProjectServiceArguments } from './ProjectService';

const projectUuid = 'project-uuid';
const organizationUuid = 'test-org-uuid';
const licensedConfig = {
    ...lightdashConfigMock,
    license: { ...lightdashConfigMock.license, licenseKey: 'license' },
};

const projectModel = {
    getSummary: vi.fn(async () => ({ organizationUuid, projectUuid })),
    findBrand: vi.fn(),
    updateBrand: vi.fn(),
    findBrandLogoFileUuidsInOrganization: vi.fn(async () => [] as string[]),
};
const organizationBrandModel = {
    findBrand: vi.fn(),
    updateBrand: vi.fn(),
    createBrandLogoFile: vi.fn(),
    findBrandLogoFile: vi.fn(),
    deleteUnusedBrandLogoFiles: vi.fn(async () => 0),
};

const buildService = () =>
    new ProjectService({
        lightdashConfig: licensedConfig,
        projectModel,
        organizationBrandModel,
    } as unknown as ProjectServiceArguments);

const brand: SaveProjectBrandRequest = {
    domain: '',
    name: 'Acme',
    description: null,
    logos: [],
    colors: [],
    fonts: [],
};

beforeEach(() => vi.clearAllMocks());

describe('project brand', () => {
    it('returns null when the project has no brand', async () => {
        projectModel.findBrand.mockResolvedValueOnce(null);
        expect(
            await buildService().getProjectBrand(buildAccount(), projectUuid),
        ).toBeNull();
        expect(projectModel.findBrand).toHaveBeenCalledWith(projectUuid);
    });

    it('rejects a logo url that is not http(s) or an uploaded file', async () => {
        await expect(
            buildService().updateProjectBrand(buildAccount(), projectUuid, {
                ...brand,
                logos: [
                    {
                        type: 'logo',
                        theme: null,
                        url: 'ftp://x/logo.png',
                        format: null,
                    },
                ],
            }),
        ).rejects.toBeInstanceOf(ParameterError);
        expect(projectModel.updateBrand).not.toHaveBeenCalled();
    });

    it('forbids update without project update permission', async () => {
        const account = buildAccount();
        account.user.ability = new Ability<PossibleAbilities>([
            { subject: 'Project', action: ['view'] },
        ]);
        await expect(
            buildService().updateProjectBrand(account, projectUuid, brand),
        ).rejects.toBeInstanceOf(ForbiddenError);
        expect(projectModel.updateBrand).not.toHaveBeenCalled();
    });

    it('clears brand with null', async () => {
        projectModel.updateBrand.mockResolvedValueOnce(null);
        expect(
            await buildService().updateProjectBrand(
                buildAccount(),
                projectUuid,
                null,
            ),
        ).toBeNull();
        expect(projectModel.updateBrand).toHaveBeenCalledWith(
            projectUuid,
            null,
        );
        expect(
            organizationBrandModel.deleteUnusedBrandLogoFiles,
        ).toHaveBeenCalledWith(organizationUuid, []);
    });

    it('keeps logo files used by project brands', async () => {
        const account = buildAccount();
        account.user.ability = new Ability<PossibleAbilities>([
            {
                action: 'manage',
                subject: 'Organization',
                conditions: { organizationUuid },
            },
        ]);
        projectModel.findBrandLogoFileUuidsInOrganization.mockResolvedValueOnce(
            ['abc'],
        );
        await new OrganizationBrandService({
            lightdashConfig: licensedConfig,
            organizationBrandModel,
            projectModel,
            instanceBrandService: new InstanceBrandService(),
            licenseService: new LicenseService({ licenseKey: null }),
        }).saveBrand(account, brand);
        expect(
            projectModel.findBrandLogoFileUuidsInOrganization,
        ).toHaveBeenCalledWith(organizationUuid);
        expect(
            organizationBrandModel.deleteUnusedBrandLogoFiles,
        ).toHaveBeenCalledWith(organizationUuid, ['abc']);
    });
});
