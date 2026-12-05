// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { type PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAppName } from '../../../components/common/documentTitleStore';
import EmbeddedApp from './EmbeddedApp';

const embed = vi.hoisted(() => ({
    backgroundColor: null as string | null,
    mode: 'direct' as const,
}));
const brand = vi.hoisted(() => ({
    logoUrl: null as string | null,
    name: null as string | null,
}));

vi.mock('../../providers/Embed/useEmbed', () => ({ default: () => embed }));
vi.mock('../../providers/Embed/useIsEmbedded', () => ({ default: () => true }));
vi.mock('../../../hooks/useRouteProjectUuid', () => ({
    useRouteProjectUuid: () => undefined,
}));
vi.mock('../../../hooks/organization/useWhiteLabelBrand', () => ({
    useWhiteLabelBrand: () => ({
        ...brand,
        isResolved: true,
        isInstanceBrandResolved: true,
    }),
}));
vi.mock('../../providers/Embed/EmbedProvider', () => ({
    default: ({ children }: PropsWithChildren) => children,
}));

describe('iframe background lifecycle', () => {
    afterEach(() => {
        cleanup();
        embed.backgroundColor = null;
    });

    it.each([
        ['#ffffff', 'rgb(255, 255, 255)', '#ffffff'],
        ['transparent', 'transparent', 'transparent'],
        ['#f008', 'rgba(255, 0, 0, 0.533)', 'transparent'],
        ['#ff000080', 'rgba(255, 0, 0, 0.5)', 'transparent'],
        ['#f00F', 'rgb(255, 0, 0)', '#f00F'],
        ['#ff0000FF', 'rgb(255, 0, 0)', '#ff0000FF'],
    ])(
        'applies %s and cleans up when leaving the embed',
        (color, expected, headerColor) => {
            embed.backgroundColor = color;
            const { unmount } = render(<EmbeddedApp />, {
                wrapper: MemoryRouter,
            });

            expect(document.body.style.backgroundColor).toBe(expected);
            expect(document.documentElement.style.backgroundColor).toBe(
                expected,
            );
            expect(
                document.documentElement.style.getPropertyValue(
                    '--ld-embed-header-background-color',
                ),
            ).toBe(headerColor);

            unmount();

            expect(document.body.style.backgroundColor).toBe('');
            expect(document.documentElement.style.backgroundColor).toBe('');
            expect(
                document.documentElement.style.getPropertyValue(
                    '--ld-embed-header-background-color',
                ),
            ).toBe('');
            expect(
                document.documentElement.style.getPropertyValue(
                    '--ld-embed-header-surface-color',
                ),
            ).toBe('');
        },
    );

    it('leaves theme backgrounds alone without a custom color', () => {
        render(<EmbeddedApp />, { wrapper: MemoryRouter });

        expect(document.body.style.backgroundColor).toBe('');
        expect(document.documentElement.style.backgroundColor).toBe('');
        expect(
            document.documentElement.style.getPropertyValue(
                '--ld-embed-header-surface-color',
            ),
        ).toBe('');
    });
});

describe('iframe embed brand', () => {
    afterEach(() => {
        cleanup();
        brand.logoUrl = null;
        brand.name = null;
        document.head.innerHTML = '';
    });

    it('shows the project brand favicon and tab name', () => {
        const favicon = document.createElement('link');
        favicon.rel = 'icon';
        favicon.href = '/favicon.ico';
        document.head.appendChild(favicon);
        brand.logoUrl = 'data:image/png;base64,bG9nbw==';
        brand.name = 'Acme Analytics';

        const { unmount } = render(<EmbeddedApp />, { wrapper: MemoryRouter });

        expect(favicon).toHaveAttribute('href', brand.logoUrl);
        expect(getAppName()).toBe('Acme Analytics');

        unmount();
        expect(favicon).toHaveAttribute('href', '/favicon.ico');
    });

    it('never falls back to the Lightdash name without a brand', () => {
        render(<EmbeddedApp />, { wrapper: MemoryRouter });

        expect(getAppName()).toBeNull();
    });
});
