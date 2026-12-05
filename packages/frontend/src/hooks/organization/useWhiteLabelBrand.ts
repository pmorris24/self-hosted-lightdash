import { pickBrandLogo } from '@lightdash/common';
import useIsEmbedded from '../../ee/providers/Embed/useIsEmbedded';
import useApp from '../../providers/App/useApp';
import { useProjectBrand } from '../useProjectBrand';
import { useOrganizationBrand } from './useOrganizationBrand';

// Inside a project its brand wins, then the organization brand when signed in, then the instance brand
export const useWhiteLabelBrand = (
    projectUuid?: string,
): {
    logoUrl: string | null;
    name: string | null;
    isResolved: boolean;
    isInstanceBrandResolved: boolean;
} => {
    const { health, user } = useApp();
    const isEmbedded = useIsEmbedded();
    const canUseBrand =
        !!health.data?.license?.valid && health.data.isAuthenticated;
    const enabled = canUseBrand && !!user.data?.organizationUuid && !isEmbedded;
    const { data, isError } = useOrganizationBrand({ enabled });
    const project = useProjectBrand(projectUuid, {
        enabled,
        keepPreviousData: true,
    });
    const isProjectResolved =
        !projectUuid || project.isError || project.data !== undefined;
    const isResolved =
        health.isError ||
        (!!health.data &&
            (!canUseBrand ||
                user.isError ||
                (!!user.data &&
                    (!enabled ||
                        ((isError || data !== undefined) &&
                            isProjectResolved)))));

    const brand = enabled && !isError ? (data ?? null) : null;
    const projectBrand =
        enabled && projectUuid && !project.isError
            ? (project.data ?? null)
            : null;
    const instanceBrand = isEmbedded
        ? null
        : (health.data?.instanceBrand ?? null);

    return {
        logoUrl:
            (projectBrand ? pickBrandLogo(projectBrand.logos)?.url : null) ??
            (brand ? pickBrandLogo(brand.logos)?.url : null) ??
            instanceBrand?.logoUrl ??
            null,
        name:
            projectBrand?.name?.trim() ||
            brand?.name?.trim() ||
            instanceBrand?.name ||
            null,
        isResolved,
        // Auth pages can't wait for the org brand: the user query may never run there
        isInstanceBrandResolved: health.isError || !!health.data,
    };
};
