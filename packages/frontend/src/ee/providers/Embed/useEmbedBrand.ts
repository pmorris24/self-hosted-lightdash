import { type ApiError, type ResolvedBrand } from '@lightdash/common';
import { useQuery } from '@tanstack/react-query';
import { useLightdashApi } from '../../../providers/LightdashApi/useLightdashApi';
import useEmbed from './useEmbed';

// The embedded project's brand (organization brand as fallback), read with the embed token
export const useEmbedBrand = () => {
    const lightdashApi = useLightdashApi();
    const { embedToken, projectUuid } = useEmbed();
    return useQuery<ResolvedBrand | null, ApiError>({
        queryKey: ['embed_brand', projectUuid],
        queryFn: () =>
            lightdashApi<ResolvedBrand | null>({
                url: `/embed/${projectUuid}/brand`,
                method: 'GET',
                body: undefined,
            }),
        enabled: !!embedToken && !!projectUuid,
    });
};
