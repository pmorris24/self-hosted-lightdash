import { renderHook } from '@testing-library/react';
import { type FC, type PropsWithChildren } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { useRouteProjectUuid } from './useRouteProjectUuid';

const UUID = '3675b69e-8324-4110-bdca-059031aa8da3';
vi.mock('./useProjects', () => ({
    useProjects: () => ({ data: [{ projectUuid: UUID, slug: 'exiger' }] }),
}));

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
        const { result } = renderHook(() => useRouteProjectUuid(), {
            wrapper: at(path),
        });
        expect(result.current).toBe(expected);
    });
});
