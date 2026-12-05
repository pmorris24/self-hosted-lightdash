import { useContext } from 'react';
import { UNSAFE_LocationContext } from 'react-router';
import { validate as isUuidString } from 'uuid';
import useApp from '../providers/App/useApp';
import { useProjects } from './useProjects';

// Route-only project uuid for global UI (favicon, title, nav logo): no localStorage fallback.
// In-app URLs use the project slug, so resolve it like ProjectRoute does.
export const useRouteProjectUuid = (): string | undefined => {
    // Not useLocation: it throws outside a Router (the SDK mounts AppProvider outside its
    // MemoryRouter). The context is null there, and re-renders on every navigation inside one.
    const location = useContext(UNSAFE_LocationContext)?.location;
    const routeIdentifier =
        location?.pathname.match(/^\/projects\/([^/]+)/)?.[1];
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
