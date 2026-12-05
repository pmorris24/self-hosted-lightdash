import type { ApiOrganizationDesign } from '../ee/designs/types';
import type {
    OrganizationBrand,
    SaveOrganizationBrandRequest,
} from './organizationBrand';

export type ProjectBrand = Omit<OrganizationBrand, 'organizationUuid'> & {
    /**
     * @format uuid
     */
    projectUuid: string;
};

export type SaveProjectBrandRequest = SaveOrganizationBrandRequest;

export type ApiProjectBrandResponse = {
    status: 'ok';
    results: ProjectBrand | null;
};

export type UpdateProjectDefaultDesignRequest = {
    /**
     * @format uuid
     */
    designUuid: string | null;
};

export type ApiProjectDefaultDesignResponse = {
    status: 'ok';
    results: ApiOrganizationDesign | null;
};
