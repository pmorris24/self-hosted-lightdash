import {
    getErrorMessage,
    resolveBrand,
    type ResolvedBrand,
} from '@lightdash/common';
import type { OrganizationBrandModel } from '../../models/OrganizationBrandModel';
import type { ProjectModel } from '../../models/ProjectModel/ProjectModel';
import { BaseService } from '../BaseService';
import type { LicenseService } from '../LicenseService/LicenseService';
import {
    BRAND_LOGO_FILE_URL_PATTERN,
    PROJECT_BRAND_LOGO_FILE_URL_PATTERN,
} from '../OrganizationBrandService/OrganizationBrandService';

export type BrandLogoFile = { contentType: string; data: Buffer };

export type ResolvedBrandWithLogoFile = ResolvedBrand & {
    // Bytes of an uploaded logo: its URL needs a session, so emails inline it and embeds get a data URL
    logoFile: BrandLogoFile | null;
};

type BrandResolverArguments = {
    projectModel: Pick<ProjectModel, 'getSummary' | 'findBrand'>;
    organizationBrandModel: Pick<
        OrganizationBrandModel,
        'findBrand' | 'findBrandLogoFile'
    >;
    licenseService: Pick<LicenseService, 'getLicenseStatus'>;
};

// One place that decides which brand content from a project carries out of the app
export class BrandResolver extends BaseService {
    constructor(private readonly dependencies: BrandResolverArguments) {
        super({ serviceName: 'BrandResolver' });
    }

    async forProject(
        projectUuid: string,
    ): Promise<ResolvedBrandWithLogoFile | null> {
        // Same gate as the app shell: brands are a licensed feature
        if (!this.dependencies.licenseService.getLicenseStatus().valid) {
            return null;
        }
        try {
            const { organizationUuid } =
                await this.dependencies.projectModel.getSummary(projectUuid);
            const [projectBrand, organizationBrand] = await Promise.all([
                this.dependencies.projectModel.findBrand(projectUuid),
                this.dependencies.organizationBrandModel.findBrand(
                    organizationUuid,
                ),
            ]);
            const brand = resolveBrand(projectBrand, organizationBrand ?? null);
            if (!brand) return null;
            // Uploaded logos are scoped: org logos live under /org/brand, project logos under /projects/{uuid}/brand
            const projectMatch = brand.logoUrl?.match(
                PROJECT_BRAND_LOGO_FILE_URL_PATTERN,
            );
            const orgMatch = brand.logoUrl?.match(BRAND_LOGO_FILE_URL_PATTERN);
            let scope:
                | { logoFileUuid: string; projectUuid: string | null }
                | undefined;
            if (projectMatch)
                scope = {
                    logoFileUuid: projectMatch[2],
                    projectUuid: projectMatch[1],
                };
            else if (orgMatch)
                scope = { logoFileUuid: orgMatch[1], projectUuid: null };
            const logoFileUuid = scope?.logoFileUuid;
            const logoFile = scope
                ? await this.dependencies.organizationBrandModel.findBrandLogoFile(
                      organizationUuid,
                      scope,
                  )
                : undefined;
            return {
                ...brand,
                logoUrl: logoFileUuid && !logoFile ? null : brand.logoUrl,
                logoFile: logoFile
                    ? {
                          contentType: logoFile.content_type,
                          data: logoFile.data,
                      }
                    : null,
            };
        } catch (error) {
            // A missing brand must never block a delivery or an embed
            this.logger.warn('Failed to resolve brand', {
                projectUuid,
                error: getErrorMessage(error),
            });
            return null;
        }
    }
}
