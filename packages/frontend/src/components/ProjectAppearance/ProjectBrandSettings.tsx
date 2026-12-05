import { Button, Select, Skeleton, Stack } from '@mantine/core';
import { type FC } from 'react';
import { useOrganizationDesigns } from '../../features/organizationDesigns/hooks/useOrganizationDesigns';
import useHealth from '../../hooks/health/useHealth';
import { useUpdateProjectColorPalette } from '../../hooks/useProject';
import {
    useProjectBrand,
    useProjectDefaultDesign,
    useSaveProjectBrand,
    useUpdateProjectDefaultDesign,
} from '../../hooks/useProjectBrand';
import InlineErrorState from '../common/InlineErrorState';
import { SettingRow, SettingsSection } from '../common/Settings/SettingLayout';
import { SettingsCard } from '../common/Settings/SettingsCard';
import { BrandAppearanceForm } from '../UserSettings/AppearanceSettingsPanel/BrandAppearanceSettings';

const ORG_DEFAULT = '__org_default__';

export const ProjectBrandSettings: FC<{
    projectUuid: string;
    // generating a palette creates an org palette, so the org permission applies
    canManageColorPalette?: boolean;
}> = ({ projectUuid, canManageColorPalette = false }) => {
    const { data: health } = useHealth();
    const canWhiteLabel = !!health?.license?.valid;
    const canFetchBrand = !!health?.hasBrandfetch;
    const {
        data: brand,
        isInitialLoading,
        isError,
        refetch,
    } = useProjectBrand(projectUuid);
    const saveMutation = useSaveProjectBrand(projectUuid);
    const updateColorPalette = useUpdateProjectColorPalette(projectUuid);
    const { data: designs = [] } = useOrganizationDesigns();
    const { data: defaultDesign } = useProjectDefaultDesign(projectUuid);
    const updateDefaultDesign = useUpdateProjectDefaultDesign(projectUuid);

    if (isInitialLoading) {
        return (
            <SettingsCard>
                <Skeleton height={240} />
            </SettingsCard>
        );
    }
    if (isError) {
        return (
            <InlineErrorState
                message="Unable to load project brand"
                onRetry={() => void refetch()}
            />
        );
    }

    return (
        <Stack gap="lg">
            <SettingsSection
                label="Brand"
                description="Give this project its own brand. Without one it uses the organisation brand. Uploading logos and Brandfetch need permission to update the organisation."
            >
                <SettingsCard>
                    <Stack gap="md">
                        <SettingRow
                            title="Organisation brand"
                            description="Remove this project's brand and use the organisation brand."
                            control={
                                <Button
                                    variant="default"
                                    size="xs"
                                    disabled={!brand}
                                    loading={saveMutation.isLoading}
                                    onClick={() => saveMutation.mutate(null)}
                                >
                                    Use organisation brand
                                </Button>
                            }
                        />
                        <Select
                            label="Default custom theme"
                            data={[
                                {
                                    value: ORG_DEFAULT,
                                    label: 'Organisation default',
                                },
                                ...designs.map((design) => ({
                                    value: design.designUuid,
                                    label: design.name,
                                })),
                            ]}
                            value={defaultDesign?.designUuid ?? ORG_DEFAULT}
                            allowDeselect={false}
                            disabled={updateDefaultDesign.isLoading}
                            onChange={(value) =>
                                updateDefaultDesign.mutate(
                                    !value || value === ORG_DEFAULT
                                        ? null
                                        : value,
                                )
                            }
                        />
                    </Stack>
                </SettingsCard>
            </SettingsSection>
            {/* same gate as the org panel */}
            {(canWhiteLabel || canFetchBrand || brand) && (
                <BrandAppearanceForm
                    // remount after save or clear so the form starts from the stored brand
                    key={String(brand?.updatedAt ?? 'none')}
                    brand={brand ?? null}
                    saveMutation={saveMutation}
                    onPaletteCreated={(uuid) => updateColorPalette.mutate(uuid)}
                    canFetchBrand={canFetchBrand}
                    canWhiteLabel={canWhiteLabel}
                    canManageColorPalette={canManageColorPalette}
                />
            )}
        </Stack>
    );
};
