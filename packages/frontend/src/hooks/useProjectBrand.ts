import {
    type ApiCreatedColorPaletteResponse,
    type ApiError,
    type CreateColorPalette,
    type ApiOrganizationDesign,
    type ProjectBrand,
    type SaveProjectBrandRequest,
} from '@lightdash/common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLightdashApi } from '../providers/LightdashApi/useLightdashApi';
import useToaster from './toaster/useToaster';

export const useProjectBrand = (
    projectUuid?: string,
    options?: { enabled?: boolean; keepPreviousData?: boolean },
) => {
    const lightdashApi = useLightdashApi();
    return useQuery<ProjectBrand | null, ApiError>({
        queryKey: ['project_brand', projectUuid],
        queryFn: () =>
            lightdashApi<ProjectBrand | null>({
                url: `/projects/${projectUuid}/brand`,
                method: 'GET',
                body: undefined,
            }),
        enabled: !!projectUuid && (options?.enabled ?? true),
        // Opt-in (white-label chrome only): avoids a neutral flash on project switch, but a
        // settings form would show and could save the previous project's brand
        keepPreviousData: options?.keepPreviousData ?? false,
    });
};

// null clears the project brand (DELETE: the API rejects a PUT with a null body)
export const useSaveProjectBrand = (projectUuid: string) => {
    const lightdashApi = useLightdashApi();
    const queryClient = useQueryClient();
    const { showToastSuccess, showToastApiError } = useToaster();
    return useMutation<
        ProjectBrand | null,
        ApiError,
        SaveProjectBrandRequest | null
    >(
        (data) =>
            lightdashApi<ProjectBrand | null>({
                url: `/projects/${projectUuid}/brand`,
                method: data ? 'PUT' : 'DELETE',
                body: data ? JSON.stringify(data) : undefined,
            }),
        {
            mutationKey: ['project_brand_save', projectUuid],
            onSuccess: async () => {
                await queryClient.invalidateQueries([
                    'project_brand',
                    projectUuid,
                ]);
                showToastSuccess({ title: 'Project brand saved' });
            },
            onError: ({ error }) => {
                showToastApiError({
                    title: 'Failed to save project brand',
                    apiError: error,
                });
            },
        },
    );
};

export const useProjectDefaultDesign = (projectUuid?: string) => {
    const lightdashApi = useLightdashApi();
    return useQuery<ApiOrganizationDesign | null, ApiError>({
        queryKey: ['project_default_design', projectUuid],
        queryFn: () =>
            lightdashApi<ApiOrganizationDesign | null>({
                url: `/projects/${projectUuid}/defaultDesign`,
                method: 'GET',
                body: undefined,
            }),
        enabled: !!projectUuid,
    });
};

export const useUpdateProjectDefaultDesign = (projectUuid: string) => {
    const lightdashApi = useLightdashApi();
    const queryClient = useQueryClient();
    const { showToastApiError } = useToaster();
    return useMutation<undefined, ApiError, string | null>(
        (designUuid) =>
            lightdashApi<undefined>({
                url: `/projects/${projectUuid}/defaultDesign`,
                method: 'PATCH',
                body: JSON.stringify({ designUuid }),
            }),
        {
            mutationKey: ['project_default_design_update', projectUuid],
            onSuccess: () =>
                queryClient.invalidateQueries([
                    'project_default_design',
                    projectUuid,
                ]),
            onError: ({ error }) => {
                showToastApiError({
                    title: 'Failed to update default theme',
                    apiError: error,
                });
            },
        },
    );
};

// Creates a palette from the project brand and points this project at it
export const useCreateProjectBrandPalette = (projectUuid: string) => {
    const lightdashApi = useLightdashApi();
    const queryClient = useQueryClient();
    const { showToastSuccess, showToastApiError } = useToaster();
    return useMutation<
        ApiCreatedColorPaletteResponse['results'],
        ApiError,
        CreateColorPalette
    >(
        (data) =>
            lightdashApi<ApiCreatedColorPaletteResponse['results']>({
                url: `/projects/${projectUuid}/brand/palette`,
                method: 'POST',
                body: JSON.stringify(data),
            }),
        {
            mutationKey: ['project_brand_palette_create', projectUuid],
            onSuccess: async () => {
                await queryClient.invalidateQueries(['project', projectUuid]);
                await queryClient.invalidateQueries(['color_palettes']);
                showToastSuccess({ title: 'Project color palette updated' });
            },
            onError: ({ error }) => {
                showToastApiError({
                    title: 'Failed to create project color palette',
                    apiError: error,
                });
            },
        },
    );
};
