import { useLocation, useParams } from 'react-router';
import { validate as isUuidString } from 'uuid';
import useApp from '../providers/App/useApp';
import { useProjects } from './useProjects';

// Route-only project uuid for global UI (favicon, title): no localStorage fallback.
// In-app URLs use the project slug, so resolve it like ProjectRoute does.
export const useRouteProjectUuid = (): string | undefined => {
    const { projectUuid: identifier } = useParams<{ projectUuid: string }>();
    const isProjectPath = useLocation().pathname.startsWith('/projects/');
    const routeIdentifier = isProjectPath ? identifier : undefined;
    const isSlug = !!routeIdentifier && !isUuidString(routeIdentifier);
    const { health } = useApp();
    // Logged out, the projects request 401s and triggers a health refetch
    const { data: projects } = useProjects({
        enabled: isSlug && !!health.data?.isAuthenticated,
    });
    if (!routeIdentifier) return undefined;
    return isSlug
        ? projects?.find((project) => project.slug === routeIdentifier)
              ?.projectUuid
        : routeIdentifier;
};
