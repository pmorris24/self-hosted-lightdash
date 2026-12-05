import { Ability } from '@casl/ability';
import {
    ForbiddenError,
    ParameterError,
    type PossibleAbilities,
} from '@lightdash/common';
import { buildAccount } from '../../auth/account/account.mock';
import { lightdashConfigMock } from '../../config/lightdashConfig.mock';
import { ProjectService, type ProjectServiceArguments } from './ProjectService';

const projectUuid = 'project-uuid';
const organizationUuid = 'test-org-uuid';
const design = (designUuid: string) => ({ designUuid, files: [] });

const projectModel = {
    getSummary: vi.fn(async () => ({ organizationUuid, projectUuid })),
    getDefaultDesignUuid: vi.fn(),
    updateDefaultDesign: vi.fn(),
};
const organizationDesignModel = {
    findInOrganization: vi.fn(),
    getDefault: vi.fn(),
};

const buildService = () =>
    new ProjectService({
        lightdashConfig: lightdashConfigMock,
        projectModel,
        organizationDesignModel,
    } as unknown as ProjectServiceArguments);

beforeEach(() => vi.clearAllMocks());

describe('project default design', () => {
    it('falls back to org default when project design is null', async () => {
        projectModel.getDefaultDesignUuid.mockResolvedValueOnce(null);
        organizationDesignModel.getDefault.mockResolvedValueOnce(design('o1'));
        expect(
            await buildService().getProjectDefaultDesign(
                buildAccount(),
                projectUuid,
            ),
        ).toEqual(design('o1'));
        expect(organizationDesignModel.getDefault).toHaveBeenCalledWith(
            organizationUuid,
        );
    });

    it('prefers the project design when set', async () => {
        projectModel.getDefaultDesignUuid.mockResolvedValueOnce('p1');
        organizationDesignModel.findInOrganization.mockResolvedValueOnce(
            design('p1'),
        );
        expect(
            await buildService().getProjectDefaultDesign(
                buildAccount(),
                projectUuid,
            ),
        ).toEqual(design('p1'));
        expect(organizationDesignModel.findInOrganization).toHaveBeenCalledWith(
            organizationUuid,
            'p1',
        );
        expect(organizationDesignModel.getDefault).not.toHaveBeenCalled();
    });

    it('rejects a design from another organisation', async () => {
        organizationDesignModel.findInOrganization.mockResolvedValueOnce(
            undefined,
        );
        await expect(
            buildService().updateProjectDefaultDesign(
                buildAccount(),
                projectUuid,
                'other-org-design',
            ),
        ).rejects.toBeInstanceOf(ParameterError);
        expect(projectModel.updateDefaultDesign).not.toHaveBeenCalled();
    });

    it('sets and clears the project design', async () => {
        organizationDesignModel.findInOrganization.mockResolvedValueOnce(
            design('p1'),
        );
        await buildService().updateProjectDefaultDesign(
            buildAccount(),
            projectUuid,
            'p1',
        );
        await buildService().updateProjectDefaultDesign(
            buildAccount(),
            projectUuid,
            null,
        );
        expect(projectModel.updateDefaultDesign.mock.calls).toEqual([
            [projectUuid, 'p1'],
            [projectUuid, null],
        ]);
    });

    it('forbids update without project update permission', async () => {
        const account = buildAccount();
        account.user.ability = new Ability<PossibleAbilities>([
            { subject: 'Project', action: ['view'] },
        ]);
        await expect(
            buildService().updateProjectDefaultDesign(
                account,
                projectUuid,
                null,
            ),
        ).rejects.toBeInstanceOf(ForbiddenError);
        expect(projectModel.updateDefaultDesign).not.toHaveBeenCalled();
    });
});
