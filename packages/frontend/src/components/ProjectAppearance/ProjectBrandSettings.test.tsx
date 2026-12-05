import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadImageSize } from '../../hooks/organization/brandLogos';
import { ProjectBrandSettings } from './ProjectBrandSettings';

const api = vi.hoisted(() => vi.fn());
vi.mock('../../providers/LightdashApi/useLightdashApi', () => ({
    useLightdashApi: () => api,
}));
vi.mock('../../hooks/organization/brandLogos', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    loadImageSize: vi.fn(),
}));
vi.mock('../../hooks/health/useHealth', () => ({
    default: () => ({
        data: { license: { valid: true }, hasBrandfetch: true },
    }),
}));

const projectBrand = {
    projectUuid: 'p1',
    domain: 'exiger.com',
    name: 'Exiger',
    description: null,
    logos: [],
    colors: [{ hex: '#123456', type: 'brand', brightness: null }],
    fonts: [],
    updatedAt: '2026-12-04T00:00:00Z',
};
const responses: Record<string, unknown> = {
    'GET /projects/p1/brand': projectBrand,
    'GET /projects/p1/defaultDesign': null,
    'GET /org/designs': [{ designUuid: 'd1', name: 'Exiger theme' }],
    'GET /org/color-palettes': [],
};

const renderSettings = () =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <MantineProvider env="test">
                <ProjectBrandSettings projectUuid="p1" />
            </MantineProvider>
        </QueryClientProvider>,
    );

beforeEach(() => {
    api.mockReset().mockImplementation(
        async ({ url, method }: { url: string; method: string }) =>
            responses[`${method} ${url}`] ?? null,
    );
});
afterEach(cleanup);

describe('ProjectBrandSettings', () => {
    it('shows the project brand in the shared form', async () => {
        renderSettings();
        expect(await screen.findByDisplayValue('Exiger')).toBeInTheDocument();
        expect(screen.getByLabelText('Brand color 1')).toHaveValue('#123456');
    });

    it('saves edits to the project brand endpoint', async () => {
        renderSettings();
        fireEvent.change(await screen.findByDisplayValue('Exiger'), {
            target: { value: 'Exiger Demo' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
        await waitFor(() =>
            expect(api).toHaveBeenCalledWith(
                expect.objectContaining({
                    url: '/projects/p1/brand',
                    method: 'PUT',
                }),
            ),
        );
        const put = api.mock.calls.find(([req]) => req.method === 'PUT')![0];
        expect(JSON.parse(put.body).name).toBe('Exiger Demo');
    });

    it('clears the project brand with "Use organisation brand"', async () => {
        renderSettings();
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'Use organisation brand',
            }),
        );
        // the hook sends DELETE for null: the API rejects a PUT with a null body
        await waitFor(() =>
            expect(api).toHaveBeenCalledWith({
                url: '/projects/p1/brand',
                method: 'DELETE',
                body: undefined,
            }),
        );
    });

    it('uploads logos to the project brand endpoint', async () => {
        vi.mocked(loadImageSize).mockResolvedValue({ width: 64, height: 64 });
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:logo');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        renderSettings();
        fireEvent.click(
            await screen.findByRole('button', { name: 'Choose logo' }),
        );
        const file = new File(['image'], 'logo.png', { type: 'image/png' });
        fireEvent.change(
            await screen.findByLabelText('Choose image to upload'),
            { target: { files: [file] } },
        );
        fireEvent.click(
            await screen.findByRole('button', { name: 'Use image' }),
        );
        await waitFor(() =>
            expect(api).toHaveBeenCalledWith(
                expect.objectContaining({
                    url: '/projects/p1/brand/logos',
                    method: 'POST',
                    body: file,
                }),
            ),
        );
    });

    it('sets the project default custom theme', async () => {
        renderSettings();
        fireEvent.click(
            await screen.findByRole('combobox', {
                name: 'Default custom theme',
            }),
        );
        fireEvent.click(
            await screen.findByRole('option', { name: 'Exiger theme' }),
        );
        await waitFor(() =>
            expect(api).toHaveBeenCalledWith({
                url: '/projects/p1/defaultDesign',
                method: 'PATCH',
                body: JSON.stringify({ designUuid: 'd1' }),
            }),
        );
    });
});
