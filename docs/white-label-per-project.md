# Per-project white-label brand

This page is for Lightdash admins. It explains the difference between the
organization brand and a project brand, who can edit each, and how Lightdash
picks the brand it shows.

## Organization brand and project brand

| | Organization brand | Project brand |
|---|---|---|
| Where to edit | Settings → Appearance (`/generalSettings/appearance`) | Project settings → Brand (`/generalSettings/projectManagement/:projectUuid/brand`) |
| Applies to | Every page of the organization | Pages inside that project (`/projects/:project/...`) |
| Who can edit | Users who can update the organization (organization admins) | Users who can manage the project (project admins, and organization admins) |
| Stored in | The organization brand table | `projects.brand` on the project |

Both brands have the same shape: name, website domain, description, logos,
colors and fonts. The project Brand tab can also set a default custom theme
for the project and make a chart palette from the brand colors.

A project admin does not need any organization permission to brand their
project. A project editor or viewer cannot see the Brand tab, and the API
returns 403 for their write requests.

## Licence

Brand name and logo are white-label features. They need a valid Enterprise
licence (`LIGHTDASH_LICENSE_KEY`, see [enterprise-edition.md](enterprise-edition.md)).

- The organization brand without a licence keeps only the color import.
- The project brand without a licence is off: the Brand tab and its settings
  nav item are hidden, and every `/api/v1/projects/{uuid}/brand` route returns
  403 `Project brand requires an Enterprise license`.

## How the fallback works

Inside a project, Lightdash shows the first brand that has a value, field by
field for the name and the logo:

1. The project brand.
2. The organization brand.
3. The instance brand (set by the instance operator).
4. Lightdash.

This applies to the nav bar logo, the browser tab title and the favicon. The
project switcher shows each project's own logo. Outside a project (for example
organization settings) the project brand is not used. Embedded dashboards do
not show any white-label brand.

To remove a project brand, click **Use organisation brand** on the Brand tab.
The project then falls back to the organization brand.

## API

All routes need a signed-in user or a personal access token, except the
logo image routes: `GET /api/v1/org/brand/logos/{logoUuid}` and
`GET /api/v1/projects/{projectUuid}/brand/logos/{logoUuid}` are public, so
emails, Slack and embeds can load uploaded logos. They return 404 without a
licence or for a logo of another scope.

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/projects/{projectUuid}/brand` | view project | Get the project brand, or `null` |
| PUT | `/api/v1/projects/{projectUuid}/brand` | manage project | Save the project brand (same body as `PUT /api/v1/org/brand`) |
| DELETE | `/api/v1/projects/{projectUuid}/brand` | manage project | Clear the project brand (fall back to the organization brand) |
| POST | `/api/v1/projects/{projectUuid}/brand/logos` | manage project | Upload a logo (raw image bytes as the body); returns the URL to save in `logos` |
| POST | `/api/v1/projects/{projectUuid}/brand/fetch` | manage project | Preview a brand for a domain from Brandfetch; nothing is saved |
| POST | `/api/v1/projects/{projectUuid}/brand/palette` | manage project | Create a chart palette from the brand colors and use it for this project |

`PUT` body example:

```json
{
    "domain": "acme.com",
    "name": "Acme Analytics",
    "description": null,
    "logos": [],
    "colors": [{ "hex": "#123abc", "type": "brand", "brightness": null }],
    "fonts": []
}
```

All routes return 403 without a valid Enterprise licence.

## Limits

- Logos: PNG, JPEG, WebP, GIF or SVG, 512 KB or smaller, square (width and
  height within 1%). A logo URL must start with `http://` or `https://`.
- Colors: 6-digit hex values (`#rrggbb`).
- Brandfetch import needs a Brandfetch API key on the instance. Without it the
  Website import button is hidden.
- The brand palette button is hidden when the instance overrides the color
  palette.
- Uploaded logos that no brand uses any more are deleted when a brand is saved.
