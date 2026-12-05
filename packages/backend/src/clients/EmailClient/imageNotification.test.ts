import fs from 'fs';
import Handlebars from 'handlebars';
import { JSDOM } from 'jsdom';
import path from 'path';

const render = Handlebars.compile(
    fs.readFileSync(
        path.join(__dirname, 'templates/imageNotification.html'),
        'utf8',
    ),
);

describe('image notification layout', () => {
    it.each([true, false])(
        'renders the inline image with fitImageToWidth=%s',
        (fitImageToWidth) => {
            const imageUrl = 'cid:chart-image';
            const { document } = new JSDOM(
                render({ fitImageToWidth, imageUrl }),
            ).window;
            const image = document.querySelector(`img[src="${imageUrl}"]`);

            expect(image?.closest('table')?.getAttribute('width')).toBe(
                fitImageToWidth ? '100%' : null,
            );
            expect(image?.getAttribute('width')).toBe(
                fitImageToWidth ? '100%' : '630',
            );
            expect(image?.hasAttribute('height')).toBe(!fitImageToWidth);
        },
    );
});

describe('image notification brand', () => {
    it('shows the project brand logo, accent colour and app name', () => {
        const html = render({
            brandLogo: true,
            logoSrc: 'cid:brand-logo',
            appName: 'Acme Analytics',
            accentColor: '#ff0000',
            host: 'https://app.example.com',
            includeLinks: true,
            url: 'https://app.example.com/chart',
        });
        const { document } = new JSDOM(html).window;
        const logo = document.querySelector('img[src="cid:brand-logo"]');

        expect(logo?.getAttribute('alt')).toBe('Acme Analytics');
        expect(logo?.getAttribute('height')).toBe('32');
        expect(html).not.toContain('banner.jpg');
        expect(html).not.toMatch(/#7262ff/i);
        expect(html).toContain('background-color: #ff0000');
        expect(document.body.textContent).toMatch(/View\s+in\s+Acme Analytics/);
    });

    it('keeps the Lightdash look without a brand', () => {
        const html = render({
            logoSrc: 'https://app.example.com/lightdash-logo.png',
            appName: 'Lightdash',
            accentColor: '#7262ff',
            host: 'https://app.example.com',
        });
        expect(html).toContain('banner.jpg');
        expect(html).toContain('height="20.859375"');
    });
});
