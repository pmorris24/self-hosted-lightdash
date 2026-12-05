import { type Knex } from 'knex';
import type { DbOrganizationBrand as Brand } from '../entities/organizationBrand';

const LogoFilesTable = 'organization_brand_logo_files';
const ScopeMigrationName =
    '20261205120000_add_project_uuid_to_organization_brand_logo_files';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ORG_LOGO_URL = new RegExp(`^/api/v1/org/brand/logos/(${UUID})$`, 'i');
const PROJECT_LOGO_URL = new RegExp(
    `^/api/v1/projects/(${UUID})/brand/logos/(${UUID})$`,
    'i',
);

const orgLogoUuids = (brand: Brand | null): string[] =>
    (brand?.logos ?? []).flatMap(({ url }) => {
        const match = url?.match(ORG_LOGO_URL);
        return match ? [match[1].toLowerCase()] : [];
    });

const rewriteLogoUrls = (
    brand: Brand,
    rewrite: (url: string) => string | undefined,
): Brand => ({
    ...brand,
    logos: (brand.logos ?? []).map((logo) => ({
        ...logo,
        url: rewrite(logo.url) ?? logo.url,
    })),
});

// Logos uploaded to a project brand before logos were scoped live in the org scope: move them to their project
export async function up(knex: Knex): Promise<void> {
    if (!(await knex.schema.hasColumn(LogoFilesTable, 'project_uuid'))) return;
    const projects: {
        project_uuid: string;
        organization_uuid: string;
        brand: Brand;
        organization_brand: Brand | null;
    }[] = await knex('projects')
        .join(
            'organizations',
            'organizations.organization_id',
            'projects.organization_id',
        )
        .whereNotNull('projects.brand')
        .select(
            'projects.project_uuid',
            'projects.brand',
            'organizations.organization_uuid',
            'organizations.brand as organization_brand',
        );

    // A logo used by more than one project brand can belong to none of them
    const projectCount = new Map<string, number>();
    projects.forEach(({ brand }) =>
        new Set(orgLogoUuids(brand)).forEach((uuid) =>
            projectCount.set(uuid, (projectCount.get(uuid) ?? 0) + 1),
        ),
    );

    const moves = projects.map((project) => {
        const usedByOrg = new Set(orgLogoUuids(project.organization_brand));
        return {
            project,
            candidates: [...new Set(orgLogoUuids(project.brand))].filter(
                (uuid) => !usedByOrg.has(uuid) && projectCount.get(uuid) === 1,
            ),
        };
    });
    for (const { project, candidates } of moves.filter(
        (move) => move.candidates.length > 0,
    )) {
        // eslint-disable-next-line no-await-in-loop
        const moved: { logo_file_uuid: string }[] = await knex(LogoFilesTable)
            .where('organization_uuid', project.organization_uuid)
            .whereNull('project_uuid')
            .whereIn('logo_file_uuid', candidates)
            .update({ project_uuid: project.project_uuid })
            .returning('logo_file_uuid');
        const movedUuids = new Set(
            moved.map(({ logo_file_uuid }) => logo_file_uuid.toLowerCase()),
        );
        if (movedUuids.size > 0) {
            // eslint-disable-next-line no-await-in-loop
            await knex('projects')
                .where('project_uuid', project.project_uuid)
                .update({
                    brand: rewriteLogoUrls(project.brand, (url) => {
                        const uuid = url
                            ?.match(ORG_LOGO_URL)?.[1]
                            .toLowerCase();
                        return uuid && movedUuids.has(uuid)
                            ? `/api/v1/projects/${project.project_uuid}/brand/logos/${uuid}`
                            : undefined;
                    }),
                });
        }
    }
}

export async function down(knex: Knex): Promise<void> {
    if (!(await knex.schema.hasColumn(LogoFilesTable, 'project_uuid'))) return;
    const scoping: { migration_time: Date } | undefined = await knex(
        'knex_migrations',
    )
        .where('name', 'like', `${ScopeMigrationName}%`)
        .first('migration_time');
    if (!scoping) return;
    // Every logo uploaded before scoping was an org logo, so a project one from then was moved by up
    const rows: { logo_file_uuid: string; project_uuid: string }[] = await knex(
        LogoFilesTable,
    )
        .whereNotNull('project_uuid')
        .andWhere('created_at', '<', scoping.migration_time)
        .select('logo_file_uuid', 'project_uuid');
    const byProject = new Map<string, Set<string>>();
    rows.forEach(({ logo_file_uuid, project_uuid }) =>
        byProject.set(
            project_uuid,
            (byProject.get(project_uuid) ?? new Set()).add(
                logo_file_uuid.toLowerCase(),
            ),
        ),
    );

    for (const [projectUuid, uuids] of byProject) {
        // eslint-disable-next-line no-await-in-loop
        const project: { brand: Brand | null } | undefined = await knex(
            'projects',
        )
            .where('project_uuid', projectUuid)
            .first('brand');
        if (project?.brand) {
            // eslint-disable-next-line no-await-in-loop
            await knex('projects')
                .where('project_uuid', projectUuid)
                .update({
                    brand: rewriteLogoUrls(project.brand, (url) => {
                        const match = url?.match(PROJECT_LOGO_URL);
                        return match &&
                            match[1].toLowerCase() ===
                                projectUuid.toLowerCase() &&
                            uuids.has(match[2].toLowerCase())
                            ? `/api/v1/org/brand/logos/${match[2].toLowerCase()}`
                            : undefined;
                    }),
                });
        }
        // eslint-disable-next-line no-await-in-loop
        await knex(LogoFilesTable)
            .where('project_uuid', projectUuid)
            .whereIn('logo_file_uuid', [...uuids])
            .update({ project_uuid: null });
    }
}
