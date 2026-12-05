import {
    type HomepageCtaBlock,
    type HomepageCtaTarget,
} from '@lightdash/common';
import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CtaBlockView } from './CtaBlock';

vi.mock('../../../../hooks/appearance/useProjectColorPalette', () => ({
    useProjectColorPalette: () => ({ data: undefined }),
}));
const brands = vi.hoisted(() => ({
    org: undefined as unknown,
    project: undefined as unknown,
}));
vi.mock('../../../../hooks/organization/useOrganizationBrand', () => ({
    useOrganizationBrand: () => ({ data: brands.org }),
}));
vi.mock('../../../../hooks/useProjectBrand', () => ({
    useProjectBrand: (projectUuid?: string) => ({
        data: projectUuid ? brands.project : undefined,
    }),
}));
vi.mock('../../../../providers/App/useApp', () => ({
    default: () => ({ health: { data: { license: { valid: true } } } }),
}));
vi.mock('../../../../hooks/useSpaces', () => ({
    usePersonalSpace: () => ({ data: null }),
}));
vi.mock('../../../../hooks/useProjectRoute', () => ({
    useProjectUrlIdentifier: () => 'p1',
}));
vi.mock('../../../../providers/Tracking/useTracking', () => ({
    default: () => ({ track: vi.fn() }),
}));
vi.mock('../hooks/useHomepageAiState', () => ({
    useHomepageAiState: () => ({ canAskAi: true }),
}));
vi.mock('../hooks/useRuntimeEmptyBlocks', () => ({
    useReportRuntimeEmpty: vi.fn(),
}));

const block = (target: HomepageCtaTarget): HomepageCtaBlock => ({
    id: 'b1',
    type: 'cta',
    config: { buttonLabel: 'Go', target },
});

const renderCta = (target: HomepageCtaTarget) =>
    render(
        <MantineProvider env="test">
            <MemoryRouter>
                <CtaBlockView
                    block={block(target)}
                    projectUuid="p1"
                    itemSpan={null}
                />
            </MemoryRouter>
        </MantineProvider>,
    );

describe('CtaBlockView links', () => {
    it('opens external custom links in a new tab', () => {
        renderCta({ type: 'link', url: 'https://example.com/survey' });
        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', 'https://example.com/survey');
        expect(link).toHaveAttribute('target', '_blank');
    });

    it('navigates same-origin custom links in-app', () => {
        renderCta({
            type: 'link',
            url: `${window.location.origin}/projects/p1/spaces/s1`,
        });
        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', '/projects/p1/spaces/s1');
        expect(link).not.toHaveAttribute('target');
    });

    it('navigates a space target in-app', () => {
        renderCta({ type: 'space', spaceUuid: 's1', label: 'Finance' });
        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', '/projects/p1/spaces/s1');
        expect(link).not.toHaveAttribute('target');
    });
});

describe('CtaBlockView brand theme', () => {
    afterEach(() => {
        brands.org = undefined;
        brands.project = undefined;
    });

    const brandColor = (hex: string) => ({
        colors: [{ hex, type: 'brand', brightness: 100 }],
    });

    it('uses project brand colours inside a project', () => {
        brands.org = brandColor('#111111');
        brands.project = brandColor('#00a3e0');
        renderCta({ type: 'link', url: 'https://example.com' });
        expect(screen.getByRole('link')).toHaveAttribute(
            'style',
            expect.stringContaining('#00a3e0'),
        );
    });

    it('falls back to org brand colours without a project brand', () => {
        brands.org = brandColor('#111111');
        renderCta({ type: 'link', url: 'https://example.com' });
        expect(screen.getByRole('link')).toHaveAttribute(
            'style',
            expect.stringContaining('#111111'),
        );
    });
});
