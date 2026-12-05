import { SEED_PROJECT } from '@lightdash/common';
import {
    expect,
    json,
    loginAs,
    loginWithPermissions,
    SEED_USERS,
    test,
    TrackedApi,
} from '../../../support/test';

const PROJECT_UUID = SEED_PROJECT.project_uuid;
const BRAND_URL = `/generalSettings/projectManagement/${PROJECT_UUID}/brand`;
const BRAND_API = `/api/v1/projects/${PROJECT_UUID}/brand`;
const BRAND_NAME = `E2E Project Brand ${Date.now()}`;
const BRAND_COLOR = '#123abc';

type BrandName = { name: string | null } | null;

const isLicensed = async (api: TrackedApi) => {
    const response = await api.get('/api/v1/health');
    const health = await json<{ license: { valid: boolean } }>(response);
    return health.license.valid;
};

test.describe.serial('Settings - Project brand', () => {
    test.beforeEach(async ({ api }) => {
        await loginAs(api.raw, SEED_USERS.admin);
        // project brand is licence-gated like the organization white-label brand
        test.skip(!(await isLicensed(api)), 'Needs an Enterprise license');
        await api.delete(BRAND_API);
    });

    test.afterAll(async ({ browser }) => {
        const page = await browser.newPage();
        await loginAs(page.request, SEED_USERS.admin);
        await page.request.delete(BRAND_API);
        await page.close();
    });

    test('Admin sets the project name and colour; the org brand is unchanged', async ({
        page,
        api,
    }) => {
        const orgBefore = await json<BrandName>(
            await api.get('/api/v1/org/brand'),
        );

        await page.goto(BRAND_URL);
        await expect(
            page.getByRole('heading', { name: 'Brand', exact: true }),
        ).toBeVisible();

        await page.getByPlaceholder('Acme Analytics').fill(BRAND_NAME);
        await page.getByRole('button', { name: 'Add color' }).click();
        await page.getByLabel('Brand color 1').fill(BRAND_COLOR);

        const saved = page.waitForResponse(
            (response) =>
                response.url().endsWith(BRAND_API) &&
                response.request().method() === 'PUT',
        );
        await page.getByRole('button', { name: 'Save changes' }).click();
        expect((await saved).status()).toBe(200);

        const projectBrand = await json<{
            name: string | null;
            colors: { hex: string }[];
        }>(await api.get(BRAND_API));
        expect(projectBrand.name).toBe(BRAND_NAME);
        expect(projectBrand.colors.map(({ hex }) => hex.toLowerCase())).toEqual(
            [BRAND_COLOR],
        );

        // inside the project the brand name replaces the app name in the chrome
        await page.goto(`/projects/${PROJECT_UUID}/home`);
        await expect(page).toHaveTitle(new RegExp(BRAND_NAME));

        // the organization brand and its settings page are untouched
        const orgAfter = await json<BrandName>(
            await api.get('/api/v1/org/brand'),
        );
        expect(orgAfter?.name ?? null).toBe(orgBefore?.name ?? null);
        await page.goto('/generalSettings/appearance');
        await expect(page.getByPlaceholder('Acme Analytics')).toBeVisible();
        await expect(page.getByPlaceholder('Acme Analytics')).not.toHaveValue(
            BRAND_NAME,
        );
        await expect(page).not.toHaveTitle(new RegExp(BRAND_NAME));
    });

    test('Project viewer cannot see the Brand tab', async ({ page, api }) => {
        await loginWithPermissions(api.raw, 'member', [
            { role: 'viewer', projectUuid: PROJECT_UUID },
        ]);

        await page.goto('/generalSettings');
        await expect(
            page.getByRole('link', { name: 'Profile' }).first(),
        ).toBeVisible();
        await expect(page.getByRole('link', { name: 'Brand' })).toHaveCount(0);

        await page.goto(BRAND_URL);
        await expect(page.getByPlaceholder('Acme Analytics')).toHaveCount(0);

        const response = await api.put(BRAND_API, {
            data: {
                domain: '',
                name: BRAND_NAME,
                description: null,
                logos: [],
                colors: [],
                fonts: [],
            },
        });
        expect(response.status()).toBe(403);
    });
});
