import {
    type OrganizationBrand,
    type ProjectBrand,
    type ResolvedBrand,
} from '@lightdash/common';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useWhiteLabelBrand } from './useWhiteLabelBrand';

const state = vi.hoisted(() => ({
    orgBrand: undefined as OrganizationBrand | null | undefined,
    projectBrands: {} as Record<string, ProjectBrand | null>,
    projectError: false,
    isEmbedded: false,
    embedBrand: undefined as ResolvedBrand | null | undefined,
}));
vi.mock('../../providers/App/useApp', () => ({
    default: () => ({
        health: {
            data: {
                license: { valid: true, hasLicenseKey: true },
                isAuthenticated: true,
                instanceBrand: null,
            },
            isError: false,
        },
        user: { data: { organizationUuid: 'org' }, isError: false },
    }),
}));
vi.mock('./useOrganizationBrand', () => ({
    useOrganizationBrand: () => ({ data: state.orgBrand, isError: false }),
}));
vi.mock('../useProjectBrand', () => ({
    useProjectBrand: (
        projectUuid?: string,
        options?: { enabled?: boolean },
    ) => ({
        data:
            projectUuid && (options?.enabled ?? true)
                ? state.projectBrands[projectUuid]
                : undefined,
        isError: state.projectError,
    }),
}));
vi.mock('../../ee/providers/Embed/useIsEmbedded', () => ({
    default: () => state.isEmbedded,
}));
vi.mock('../../ee/providers/Embed/useEmbedBrand', () => ({
    useEmbedBrand: () => ({ data: state.embedBrand, isError: false }),
}));

const orgBrand: OrganizationBrand = {
    organizationUuid: 'org',
    domain: 'acme.com',
    name: 'Acme',
    description: null,
    logos: [
        { url: '/org-logo.png', format: 'png', theme: 'light', type: 'icon' },
    ],
    colors: [],
    fonts: [],
    updatedAt: new Date(),
};
const projectBrand: ProjectBrand = {
    projectUuid: 'p1',
    domain: 'exiger.com',
    name: 'Exiger',
    description: null,
    logos: [
        {
            url: '/project-logo.png',
            format: 'png',
            theme: 'light',
            type: 'icon',
        },
    ],
    colors: [],
    fonts: [],
    updatedAt: new Date(),
};

beforeEach(() => {
    state.orgBrand = orgBrand;
    state.projectBrands = {};
    state.projectError = false;
    state.isEmbedded = false;
    state.embedBrand = undefined;
});

describe('useWhiteLabelBrand', () => {
    it('uses the project brand inside a project', () => {
        state.projectBrands.p1 = projectBrand;
        const { result } = renderHook(() => useWhiteLabelBrand('p1'));
        expect(result.current).toMatchObject({
            logoUrl: '/project-logo.png',
            name: 'Exiger',
            isResolved: true,
        });
    });

    it('uses the org brand when projectUuid is undefined', () => {
        state.projectBrands.p1 = projectBrand;
        const { result } = renderHook(() => useWhiteLabelBrand(undefined));
        expect(result.current).toMatchObject({
            logoUrl: '/org-logo.png',
            name: 'Acme',
            isResolved: true,
        });
    });

    it('falls back to the org brand when the project brand is null', () => {
        state.projectBrands.p1 = null;
        const { result } = renderHook(() => useWhiteLabelBrand('p1'));
        expect(result.current).toMatchObject({
            logoUrl: '/org-logo.png',
            name: 'Acme',
            isResolved: true,
        });
    });

    it('falls back to the org logo when the project brand has no logos but keeps the project name', () => {
        state.projectBrands.p1 = { ...projectBrand, logos: [] };
        const { result } = renderHook(() => useWhiteLabelBrand('p1'));
        expect(result.current).toMatchObject({
            logoUrl: '/org-logo.png',
            name: 'Exiger',
        });
    });

    it('waits for the project brand before resolving', () => {
        const { result } = renderHook(() => useWhiteLabelBrand('p1'));
        expect(result.current.isResolved).toBe(false);
    });

    it('falls back to the org brand when the project brand query errors', () => {
        state.projectError = true;
        const { result } = renderHook(() => useWhiteLabelBrand('p1'));
        expect(result.current).toMatchObject({
            logoUrl: '/org-logo.png',
            name: 'Acme',
            isResolved: true,
        });
    });

    it('uses the embed brand inside an embed, never the org or instance brand', () => {
        state.isEmbedded = true;
        const { result, rerender } = renderHook(() => useWhiteLabelBrand());
        expect(result.current.isResolved).toBe(false);

        state.embedBrand = {
            name: 'Exiger',
            logoUrl: 'data:image/png;base64,bG9nbw==',
            accentColor: '#ff0000',
        };
        rerender();
        expect(result.current).toMatchObject({
            logoUrl: 'data:image/png;base64,bG9nbw==',
            name: 'Exiger',
            isResolved: true,
        });
    });
});
