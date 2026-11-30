# HORYX · Tienda de preventa

Static landing page and store for HORYX (Colombia): necklaces and bracelets made with a photo of a pet that has passed away. The site is in Spanish, has no build step, and uses a Google Sheet as its backend for inventory, orders, costs and the waitlist.

## Structure

```
index.html              Landing + store (hero, story, process, products, pre-order, FAQ)
assets/css/styles.css   Black / ivory / champagne-gold styling
assets/js/config.js     Settings you edit: Apps Script URL, Nequi link, WhatsApp, fallback prices/stock
assets/js/app.js        Cart, bundle upsell, stock limits, checkout, photo upload, waitlist
apps-script/Code.gs     Google Apps Script backend (paste into the spreadsheet)
```

## How it works

1. On load, the site reads `?action=catalog` from the Apps Script web app. That returns prices, availability, the material recipes and settings from the **HORYX · Gestión de tienda** spreadsheet.
2. Availability is based on materials, not products. Each product uses materials (Collar = 1 chain + 1 dije + 1 box, Set = 1 chain + 1 bracelet + 4 dijes + 1 box, and so on). The cart won't allow a combination the materials can't cover.
3. Checkout sends the order to the Apps Script. The script checks stock again under a lock, writes a row to **Pedidos** with status *Pendiente de pago*, saves the pet photos to a Drive folder and emails a notification. The customer then sees the order number, the Nequi payment link and a WhatsApp button for sending the receipt.
4. Every order that isn't *Cancelado* reserves stock. When a material runs out, the products that use it show **Agotado · Nueva producción pronto** and swap their button for a waitlist form.
5. Unpaid reservations older than `horas_reserva` (48 h by default) can be cancelled automatically, which frees their stock. Use the HORYX menu in the sheet.

## Connecting the sheet (one time)

1. Open the spreadsheet → **Extensiones → Apps Script**.
2. Replace the contents of `Code.gs` with `apps-script/Code.gs` from this repo and save.
3. **Implementar → Nueva implementación → Aplicación web**
   - Ejecutar como: *Yo*
   - Quién tiene acceso: *Cualquier persona*
4. Authorize, then copy the URL that ends in `/exec`.
5. Paste it into `appsScriptUrl` in `assets/js/config.js`.
6. In the sheet, fill **Configuración**: `enlace_pago` (Nequi Negocios link) and `correo_notificaciones`. WhatsApp and shipping are already set: Manizales is $5.000 (`envio_ciudad_local`, `envio_costo_local`), and every other city is contraentrega.
7. Optional: in the sheet's **HORYX** menu, choose *Activar revisión automática* to release expired reservations every hour.

If you change `Code.gs` later, deploy it again (Implementar → Gestionar implementaciones → editar → Nueva versión) so the URL stays the same.

Until `appsScriptUrl` is set, the site runs on the fallback values in `config.js`, and orders go through WhatsApp.

## Switching from pre-order to store

Set `modo` to `tienda` in the sheet's **Configuración** tab. The texts change to "listo en 5 a 7 días hábiles" (`tiempo_produccion`).

## Media

Placeholders are marked in `index.html` (`.media-ph`) and in `hero` in `config.js`. To replace one:

- Hero: `{ type: "video", src: "assets/media/proceso.mp4", poster: "assets/media/proceso.jpg" }` or `{ type: "image", src: "..." }`
- Anywhere else: put an `<img>` or `<video>` inside the `.media-ph` div.
- Logos live in `assets/img/` (wordmark and HX monogram, black and white, transparent PNG).

## Local preview

```bash
python3 -m http.server 8000
```

## Hosting

Any static host works (Netlify, Cloudflare Pages, Vercel, GitHub Pages). Point it at the repo root. There's no build command.
