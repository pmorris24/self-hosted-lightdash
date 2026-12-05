import {
    getErrorMessage,
    resolveBrand,
    type ResolvedBrand,
} from '@lightdash/common';
import type { LightdashConfig } from '../../config/parseConfig';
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
    // Bytes of an uploaded logo, only when siteUrl is not https: mail clients and Slack can't fetch it, so emails inline it
    logoFile: BrandLogoFile | null;
};

type BrandResolverArguments = {
    lightdashConfig: Pick<LightdashConfig, 'siteUrl'>;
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
            const logoPath = brand.logoUrl ?? '';
            const projectMatch = logoPath.match(
                PROJECT_BRAND_LOGO_FILE_URL_PATTERN,
            );
            const orgMatch = logoPath.match(BRAND_LOGO_FILE_URL_PATTERN);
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
            if (!scope) return { ...brand, logoFile: null };
            const logoFile =
                await this.dependencies.organizationBrandModel.findBrandLogoFile(
                    organizationUuid,
                    scope,
                );
            if (!logoFile) return { ...brand, logoUrl: null, logoFile: null };
            // Uploaded logos are public, so an https site serves them to emails, Slack and embeds by URL
            const { siteUrl } = this.dependencies.lightdashConfig;
            if (siteUrl.startsWith('https://')) {
                return {
                    ...brand,
                    logoUrl: `${siteUrl.replace(/\/$/, '')}${logoPath}`,
                    logoFile: null,
                };
            }
            return {
                ...brand,
                logoFile: {
                    contentType: logoFile.content_type,
                    data: logoFile.data,
                },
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
