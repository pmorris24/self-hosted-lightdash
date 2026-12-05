import { pickBrandLogo } from '@lightdash/common';
import { Box } from '@mantine/core';
import { useState, type FC } from 'react';
import { useProjectBrand } from '../../hooks/useProjectBrand';
import Logo from '../../svgs/logo-icon.svg?react';
import classes from './ProjectSwitcher.module.css';

const SIZE = 18;

/** Project switcher mark: the project's brand logo, else the Lightdash icon. */
export const ProjectLogo: FC<{ projectUuid: string }> = ({ projectUuid }) => {
    const { data: brand } = useProjectBrand(projectUuid);
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const logoUrl = brand ? (pickBrandLogo(brand.logos)?.url ?? null) : null;

    if (!logoUrl || logoUrl === failedUrl) {
        return (
            <Box
                component={Logo}
                w={SIZE}
                h={SIZE}
                flex="none"
                data-testid="project-logo-default"
            />
        );
    }
    return (
        <Box
            component="img"
            src={logoUrl}
            alt=""
            aria-hidden
            w={SIZE}
            h={SIZE}
            flex="none"
            className={classes.projectLogo}
            onError={() => setFailedUrl(logoUrl)}
        />
    );
};
