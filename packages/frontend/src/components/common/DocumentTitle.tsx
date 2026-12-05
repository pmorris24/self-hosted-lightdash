import { useEffect, useSyncExternalStore, type FC } from 'react';
import useEmbed from '../../ee/providers/Embed/useEmbed';
import useIsEmbedded from '../../ee/providers/Embed/useIsEmbedded';
import { useWhiteLabelBrand } from '../../hooks/organization/useWhiteLabelBrand';
import { useRouteProjectUuid } from '../../hooks/useRouteProjectUuid';
import {
    getAppName,
    isIframeEmbedPath,
    setAppName,
    subscribeToAppName,
    TAB_TITLE_PREFIX,
} from './documentTitleStore';

type Props = {
    title?: string;
};

const DEFAULT_APP_NAME = 'Lightdash';
export const BrandedAppNameSync: FC = () => {
    const { name, isResolved } = useWhiteLabelBrand(useRouteProjectUuid());
    const isEmbedded = useIsEmbedded();
    const { mode } = useEmbed();
    // Iframe embeds sync from inside the embed shell and never fall back to the app name
    const skip = isEmbedded ? mode === 'sdk' : isIframeEmbedPath();
    const brandName = isResolved
        ? name || (isEmbedded ? null : DEFAULT_APP_NAME)
        : null;
    useEffect(() => {
        if (!skip) setAppName(brandName);
    }, [brandName, skip]);
    return null;
};

export const DocumentTitle: FC<Props> = ({ title }) => {
    // SDK embeds share the host's document, so leave its title alone.
    const { mode } = useEmbed();
    const currentAppName = useSyncExternalStore(subscribeToAppName, getAppName);
    if (mode === 'sdk') {
        return null;
    }
    // Iframe embeds are white-labelled: page title and the project brand name, never Lightdash.
    if (isIframeEmbedPath()) {
        const embedTitle = [title, currentAppName].filter(Boolean).join(' - ');
        return embedTitle ? (
            <title>{`${TAB_TITLE_PREFIX}${embedTitle}`}</title>
        ) : null;
    }

    const fullTitle = currentAppName
        ? title
            ? `${TAB_TITLE_PREFIX}${title} - ${currentAppName}`
            : `${TAB_TITLE_PREFIX}${currentAppName}`
        : `${TAB_TITLE_PREFIX}${title || 'Loading…'}`;
    return <title>{fullTitle}</title>;
};
