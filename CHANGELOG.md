# SharePrism Studio releases

## SharePrism Studio 1.14.0

- Renamed the editor and web assets. SharePrism 1.12.0 exports `shareprism.js` or `shareprism.min.js`, with a matching embed tag.
- Preserved imports of previous scripts and template backups.

## Studio 1.13.1

- Copy the embed code next to Download and see draft status in Templates.
- Start on Mobile below 768 px. Jump from Layout to the preview and back.
- Move services earlier or later in reading order. The widget remains at 1.11.0.

## Studio 1.13.0

- Copy layouts between Desktop and Mobile, including icon size, label visibility, direction and both button limits. Undo the copy before editing. The exported widget remains at 1.11.0.

## Studio 1.12.0

- Copy the button or dialog appearance between Dark and Light. Undo the copy before editing the destination. Widget output remains at 1.11.0.

## Studio 1.11.0 and widget 1.11.0

- New buttons and dialogs default to Both. Customize each appearance separately or keep either component fixed.
- Older buttons keep their saved appearance on import. The button and dialog follow a shared theme signal on the page.

## Studio 1.10.0 and widget 1.10.0

- Choose a fixed dialog or export both appearances with live site and system theme detection.
- The gradient covers the full launcher perimeter. Solid borders have their own color.
- Reset now uses an in-page confirmation. Direct link uses a curved share arrow.

## Studio 1.9.1 and widget 1.9.1

- Light mode uses neutral surfaces and green accents. The theme button describes the current mode.
- Protected the editor, preview and widget from automatic darkening and improved the white interiors of service logos.
- Direct link now uses a three-node share icon. The button still copies the URL.

## Studio 1.9.0 and widget 1.9.0

- Desktop and Mobile now have separate button labels and icon sizes. Earlier settings carry over to both.
- Slack uses a single button that copies the title and link and opens Slack.

## Studio 1.8.0 and widget 1.8.0

- Added launcher images, multiline text, hover effects, and three shadow strengths.
- Added adaptive labels, icon palettes and customizable dialog surfaces, borders and shadows.
- Reworked layout limits and final rows. Copy direct link now precedes More options in the grid.
- Updated the Studio dark theme and desktop service list.

## Studio 1.7.0 and widget 1.7.0

- New configurations remove common tracking parameters by default. Saved settings and older scripts keep their original URL behavior.
- Each URL filter has an English explanation and an example showing what changes when it is on.

## Studio 1.6.0 and widget 1.6.0

- All nine Studio dropdowns follow the editor theme and support keyboard and touch input.
- The glowing button uses the original rotating border. Leave Heading empty to hide the dialog title.

## Studio 1.5.0 and widget 1.5.0

- Desktop and Mobile store independent directions and row and column limits. The widget switches at 768 px. Older settings apply to both sizes.

## Studio 1.4.0 and widget 1.4.0

- Choose horizontal or vertical button order and a limit per row or column. Both limits are saved with your settings. Earlier automatic and single-column layouts retain their behavior.

## Studio 1.3.0 and widget 1.3.0

- Choose 16, 20 or 24 px under Dialog → Icon size for built-in and custom icons. Older configurations use 16 px.

## Studio 1.2.0 and widget 1.2.0

- Restored all eleven service logos in the editor and exports. Built-in and custom logos share centered, fixed-size containers.
- Portable editor with system fonts, built-in icons and a local compressor.
- The standalone file and web edition support the existing settings and templates.

## Studio 1.1.0 and widget 1.1.0

- Rebuilt the launcher and share dialog. All eleven built-in actions use original symbols and retain their links.
- Compatibility tests retain settings only, without legacy artwork or runtime code.

## Studio 1.0.0 and widget 1.0.0

First numbered release. Both version numbers are in the guide. The widget version travels with every shareprism.js export. The file names and script tag stay stable.

- Studio adds a light and dark editor, a setup guide, an FAQ and keyboard navigation. The editor theme follows the system until you pick one. The widget theme belongs to the design.
- The widget includes clearer focus indicators and dialog controls. Its JavaScript header identifies the version.
- Browser checks cover Chromium, Firefox and WebKit. Release packaging runs after the checks pass.

## Earlier unnumbered builds

- Added optional URL filtering, private draft storage, HTTPS-only custom services, static SVG validation and a web edition with a Content Security Policy.
- Added local compression, a built-in fallback decoder, code preview, copy, templates and custom services.

## Compatibility

To update an installed widget, import its shareprism.js into Studio, check the preview and download a replacement. Keep the previous file until the new one has been tested. Published widgets do not update automatically. Older files without a version can still be imported if their configuration is supported. Import reads the settings without executing the supplied script.

The current Studio retains the earlier local draft and template formats. Back up templates before changing origin or moving between the offline and hosted editions. Disabled custom services are retained in backups and omitted from public JavaScript. Incompatible legacy URLs and logos may require editing or a safe copy. Future format changes require migration tests before release. Older Studio versions may not recognize newer options.
