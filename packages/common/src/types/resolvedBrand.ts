import {
    pickBrandLogo,
    type OrganizationBrandColor,
    type OrganizationBrandLogo,
} from './organizationBrand';

/**
 * The brand shown on content that leaves the app (emails, Slack, embeds):
 * each field comes from the project brand, else the organization brand.
 */
export type ResolvedBrand = {
    name: string | null;
    /**
     * https URL (uploaded logos are absolute on https sites), or an uploaded logo path
     */
    logoUrl: string | null;
    /**
     * Hex colour, e.g. '#7262ff'
     */
    accentColor: string | null;
};

export type ApiEmbedBrandResponse = {
    status: 'ok';
    results: ResolvedBrand | null;
};

const isHexColor = (hex: string): boolean =>
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex);

// Same pick as the Brand settings preview: accent, then brand, then the first valid colour
export const pickBrandAccentColor = (
    colors: OrganizationBrandColor[],
): string | null => {
    const valid = colors.filter((color) => isHexColor(color.hex));
    const byType = (type: string) =>
        valid.find((color) => color.type === type)?.hex;
    return byType('accent') ?? byType('brand') ?? valid[0]?.hex ?? null;
};

type BrandFields = {
    name: string | null;
    logos: OrganizationBrandLogo[];
    colors: OrganizationBrandColor[];
};

export const resolveBrand = (
    projectBrand: BrandFields | null,
    organizationBrand: BrandFields | null,
): ResolvedBrand | null => {
    const brands = [projectBrand, organizationBrand].filter(
        (brand): brand is BrandFields => brand !== null,
    );
    const first = <T>(pick: (brand: BrandFields) => T | null): T | null =>
        brands.reduce<T | null>((found, brand) => found ?? pick(brand), null);
    const resolved: ResolvedBrand = {
        name: first((brand) => brand.name?.trim() || null),
        logoUrl: first((brand) => pickBrandLogo(brand.logos)?.url ?? null),
        accentColor: first((brand) => pickBrandAccentColor(brand.colors)),
    };
    return resolved.name || resolved.logoUrl || resolved.accentColor
        ? resolved
        : null;
};
