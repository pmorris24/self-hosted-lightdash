import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type FC, type PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    useProjectBrand,
    useProjectDefaultDesign,
    useSaveProjectBrand,
    useUpdateProjectDefaultDesign,
} from './useProjectBrand';

const api = vi.hoisted(() => vi.fn());
vi.mock('../providers/LightdashApi/useLightdashApi', () => ({
    useLightdashApi: () => api,
}));
vi.mock('./toaster/useToaster', () => ({
    default: () => ({
        showToastSuccess: vi.fn(),
        showToastApiError: vi.fn(),
    }),
}));

let queryClient: QueryClient;
const wrapper: FC<PropsWithChildren> = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
beforeEach(() => {
    queryClient = new QueryClient();
    api.mockReset().mockResolvedValue(null);
});

describe('project brand hooks', () => {
    it('saves with PUT, clears with DELETE, and invalidates the brand', async () => {
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        const { result } = renderHook(() => useSaveProjectBrand('p1'), {
            wrapper,
        });
        const body = {
            domain: 'exiger.com',
            name: 'Exiger',
            description: null,
            logos: [],
            colors: [],
            fonts: [],
        };
        await act(() => result.current.mutateAsync(body));
        expect(api).toHaveBeenLastCalledWith({
            url: '/projects/p1/brand',
            method: 'PUT',
            body: JSON.stringify(body),
        });
        await act(() => result.current.mutateAsync(null));
        expect(api).toHaveBeenLastCalledWith({
            url: '/projects/p1/brand',
            method: 'DELETE',
            body: undefined,
        });
        expect(invalidate).toHaveBeenCalledWith(['project_brand', 'p1']);
    });

    it('reads and patches the project default design', async () => {
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        renderHook(() => useProjectDefaultDesign('p1'), { wrapper });
        expect(api).toHaveBeenCalledWith({
            url: '/projects/p1/defaultDesign',
            method: 'GET',
            body: undefined,
        });
        const { result } = renderHook(
            () => useUpdateProjectDefaultDesign('p1'),
            { wrapper },
        );
        await act(() => result.current.mutateAsync(null));
        expect(api).toHaveBeenCalledWith({
            url: '/projects/p1/defaultDesign',
            method: 'PATCH',
            body: JSON.stringify({ designUuid: null }),
        });
        expect(invalidate).toHaveBeenCalledWith([
            'project_default_design',
            'p1',
        ]);
    });

    it.each([
        [true, { name: 'Exiger' }],
        [false, undefined],
    ])(
        'keepPreviousData %s: data while the next project loads',
        async (keepPreviousData, expected) => {
            api.mockResolvedValueOnce({ name: 'Exiger' }).mockReturnValueOnce(
                new Promise(() => {}),
            );
            const { result, rerender } = renderHook(
                ({ projectUuid }) =>
                    useProjectBrand(projectUuid, { keepPreviousData }),
                { wrapper, initialProps: { projectUuid: 'p1' } },
            );
            await waitFor(() =>
                expect(result.current.data).toEqual({ name: 'Exiger' }),
            );
            rerender({ projectUuid: 'p2' });
            expect(api).toHaveBeenLastCalledWith(
                expect.objectContaining({ url: '/projects/p2/brand' }),
            );
            expect(result.current.data).toEqual(expected);
        },
    );
});
