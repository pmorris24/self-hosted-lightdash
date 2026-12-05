import { act, renderHook } from '@testing-library/react';
import { type FC, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRouteProjectUuid } from './useRouteProjectUuid';

const UUID = '3675b69e-8324-4110-bdca-059031aa8da3';
const state = vi.hoisted(() => ({ isAuthenticated: true }));
const useProjects = vi.hoisted(() =>
    vi.fn((options: { enabled: boolean }) => ({
        data: options.enabled
            ? [{ projectUuid: UUID, slug: 'exiger' }]
            : undefined,
    })),
);
vi.mock('./useProjects', () => ({ useProjects }));
vi.mock('../providers/App/useApp', () => ({
    default: () => ({
        health: { data: { isAuthenticated: state.isAuthenticated } },
    }),
}));
afterEach(() => window.history.pushState({}, '', '/'));
beforeEach(() => {
    state.isAuthenticated = true;
    useProjects.mockClear();
});

const at =
    (path: string): FC<PropsWithChildren> =>
    ({ children }) => (
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/projects/:projectUuid/*" element={children} />
                <Route path="/embed/:projectUuid/*" element={children} />
                <Route path="*" element={children} />
            </Routes>
        </MemoryRouter>
    );

describe('useRouteProjectUuid', () => {
    it.each([
        [`/projects/${UUID}/home`, UUID],
        ['/projects/exiger/home', UUID],
        ['/projects/unknown/home', undefined],
        [`/embed/${UUID}/dashboard`, undefined],
        ['/generalSettings', undefined],
    ])('%s -> %s', (path, expected) => {
        window.history.pushState({}, '', path);
        const { result } = renderHook(() => useRouteProjectUuid(), {
            wrapper: at(path),
        });
        expect(result.current).toBe(expected);
    });

    it('does not fetch projects when logged out', () => {
        state.isAuthenticated = false;
        window.history.pushState({}, '', '/projects/exiger/home');
        const { result } = renderHook(() => useRouteProjectUuid(), {
            wrapper: at('/projects/exiger/home'),
        });
        expect(result.current).toBeUndefined();
        expect(useProjects).toHaveBeenCalled();
        expect(
            useProjects.mock.calls.every(([options]) => !options.enabled),
        ).toBe(true);
    });

    it('updates on client-side navigation between projects', () => {
        const OTHER = '579c180d-319a-400f-b744-14319398a9a8';
        const { result } = renderHook(
            () => ({ uuid: useRouteProjectUuid(), navigate: useNavigate() }),
            { wrapper: at(`/projects/${UUID}/spaces`) },
        );
        expect(result.current.uuid).toBe(UUID);
        act(() => void result.current.navigate(`/projects/${OTHER}/spaces`));
        expect(result.current.uuid).toBe(OTHER);
        act(() => void result.current.navigate('/generalSettings'));
        expect(result.current.uuid).toBeUndefined();
    });

    it('returns undefined outside a Router', () => {
        window.history.pushState({}, '', `/projects/${UUID}/home`);
        const { result } = renderHook(() => useRouteProjectUuid());
        expect(result.current).toBeUndefined();
    });
});
