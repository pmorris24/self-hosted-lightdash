import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProjectBrand } from '../../hooks/useProjectBrand';
import { ProjectLogo } from './ProjectLogo';

vi.mock('../../hooks/useProjectBrand', () => ({ useProjectBrand: vi.fn() }));
vi.mock('../../svgs/logo-icon.svg?react', () => ({
    default: (props: object) => <svg data-testid="lightdash-mark" {...props} />,
}));

const renderLogo = () =>
    render(
        <MantineProvider>
            <QueryClientProvider client={new QueryClient()}>
                <ProjectLogo projectUuid="p1" />
            </QueryClientProvider>
        </MantineProvider>,
    );

describe('ProjectLogo', () => {
    it('shows the Lightdash mark when the project has no brand', () => {
        vi.mocked(useProjectBrand).mockReturnValue({ data: null } as never);
        renderLogo();
        expect(screen.getByTestId('project-logo-default')).toBeInTheDocument();
    });

    it('shows the project brand logo when one is set', () => {
        vi.mocked(useProjectBrand).mockReturnValue({
            data: {
                logos: [
                    { url: 'https://x/k.svg', theme: 'dark', type: 'symbol' },
                ],
            },
        } as never);
        const { container } = renderLogo();
        expect(container.querySelector('img')?.getAttribute('src')).toBe(
            'https://x/k.svg',
        );
        expect(screen.queryByTestId('project-logo-default')).toBeNull();
    });
});
