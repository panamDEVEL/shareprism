# SharePrism

[![Open SharePrism](./images/open-shareprism.svg)](https://panamdevel.github.io/shareprism/)

Design a share button in **SharePrism Studio**, preview it on desktop and mobile, then add it to your site with one script tag. The exported script reads the current page’s title and URL. No account or build step is required.

**16.7 KiB minified with all 11 services and their logos.** With WhatsApp, Reddit and Telegram, the script weighs **12.4 KiB**.

![SharePrism Studio with eleven services, the live dialog preview and the export controls.](./images/shareprism-studio.png)

## Add it to your site

1. Click **Open SharePrism** above. To work offline, download the repository ZIP, unzip it and open `SharePrism-Studio.html`.
2. Choose your **Services** and click **Show button** to try your design.
3. Download `shareprism.js` and place it beside your HTML file. If you enable **Minify JS** under **View JS**, the filename changes to `shareprism.min.js`.
4. Choose **Copy embed code** and paste the tag inside `<body>` where you want the button.

**Standard export**

```html
<script src="./shareprism.js" defer></script>
```

**Minified export**

```html
<script src="./shareprism.min.js" defer></script>
```

Use one tag per page. Open `demo/SharePrism.html` to try the included example. It uses `demo/shareprism.js` by default.

![The included article before and after the reader clicks Share now.](./images/shareprism-demo.png)

## Customize and export


<details>
<summary><strong>Match the button and dialog to your site</strong></summary>

**Button** and **Dialog** each default to **Both**. Style one theme, then use **Copy to Light** or **Copy to Dark** and adjust the colors. The toolbar switch changes only the editor.

The widget follows your site’s theme or the visitor’s system preference. For a custom theme switch, set `data-theme` on `<html>` to `light` or `dark`.

![Button colors and hover controls with a sample button, alongside dialog appearance settings.](./images/shareprism-design.png)

</details>

<details>
<summary><strong>Show labels on desktop and just icons on mobile</strong></summary>

In **Dialog → Layout**, select **Desktop**, then **Copy to Mobile**. Set **Button labels** to **Icons only**. You can also change the icon size, direction and row or column limit.

Below 768 px, SharePrism Studio starts on Mobile. Use **Live preview** and **Back to layout** to check your changes.

![Mobile settings for five 24 px icons per row and the resulting compact share dialog.](./images/shareprism-layout.png)

</details>

<details>
<summary><strong>Add a custom service and save a template</strong></summary>

Choose **Add service** and enter a name, color, static SVG and public HTTPS URL. For example, `https://example.org/save?url={url}&title={title}` passes the page URL and title to a bookmark service.

**Templates → Save** keeps a design in this browser. Use **Back up all** to move designs between devices. The status under **Templates** shows unsaved changes. **Privacy → Autosave this draft** is off by default.

![A custom bookmark service with URL placeholders and two reusable templates.](./images/shareprism-services.png)

</details>

<details>
<summary><strong>See exactly what gets shared</strong></summary>

Click a service in the preview to inspect its sample link. **Privacy** removes common tracking parameters by default. A visitor who arrives at `/post?id=7&utm_source=mail` shares `/post?id=7`.

**Direct link** copies the filtered URL. **More options** opens the device’s share menu where supported. **Slack** copies the title and link, then opens Slack so you can paste them.

![Privacy settings and a sample Reddit share URL in the link inspector.](./images/shareprism-privacy.png)

</details>

<details>
<summary><strong>Compare file sizes and update an existing export</strong></summary>

| Included services | Original | Minified |
| --- | ---: | ---: |
| All 11 | 38.7 KiB | **16.7 KiB** |
| WhatsApp, Reddit, Telegram | 31.0 KiB | **12.4 KiB** |
| WhatsApp | 28.6 KiB | **11.2 KiB** |

Measured with SharePrism v1.12.0, default styling and obfuscation off, before HTTP compression. The full minified file is 17,068 bytes. Custom icons and settings can change the size.

**View JS** shows your exact size and lets you copy, minify or obfuscate the code. To make changes later, **Import** the exported file, edit it and replace the file on your site. Copy a new tag if the filename changes.

![The View JS dialog with Minify JS enabled and a 16.7 KiB export.](./images/shareprism-source.png)

</details>

**Self-hosting** · Serve the three files in `docs/` together. For GitHub Pages, publish `main` from `/docs` and point the README button to your Pages URL.
