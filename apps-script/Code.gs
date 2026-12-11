/**
 * HORYX · Backend de la tienda en Google Sheets (Apps Script)
 *
 * - GET  ?action=catalog  -> precios, disponibilidad, materiales y configuración.
 * - POST {type:"order"}   -> valida stock, guarda el pedido en "Pedidos",
 *                            guarda las fotos en Drive y avisa por correo.
 * - POST {type:"waitlist"}-> guarda el contacto en "Lista de espera" y avisa por correo
 *                            (cuando una pieza está agotada, la web deja de tomar pedidos
 *                            y recoge los datos de quienes quieren pedir).
 *
 * Instalación: ver README.md del repositorio (sección "Conectar la hoja").
 */

var TAB = {
  pedidos: "Pedidos",
  productos: "Productos",
  materiales: "Materiales",
  config: "Configuración",
  espera: "Lista de espera"
};
var ESTADO_INICIAL = "Pendiente de pago";
var ESTADO_CANCELADO = "Cancelado";
var MAX_QTY = 20;
var MAX_FOTOS = 4;

// ---------------------------------------------------------------- web

function doGet(e) {
  return json_(catalog_());
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "Solicitud inválida." });
  }
  if (body.type === "waitlist") return json_(saveWaitlist_(body));
  if (body.type === "order") return json_(saveOrder_(body));
  return json_({ ok: false, error: "Tipo de solicitud desconocido." });
}

// ---------------------------------------------------------------- catálogo

function catalog_() {
  var ss = SpreadsheetApp.getActive();
  var settings = settings_();
  var products = {};
  rows_(ss.getSheetByName(TAB.productos)).forEach(function (r) {
    var code = String(r["Código"] || "").trim();
    if (!code) return;
    products[code] = {
      price: num_(r["Precio (COP)"]),
      available: Math.max(0, Math.floor(num_(r["Disponibles"]))),
      active: r["Activo en web"] === true || String(r["Activo en web"]).toUpperCase() === "TRUE",
      status: String(r["Estado web"] || ""),
      payUrl: String(r["Enlace de pago"] || "").trim()
    };
  });

  var materials = {}, recipes = {};
  rows_(ss.getSheetByName(TAB.materiales)).forEach(function (r) {
    var mat = String(r["Material"] || "").trim();
    if (!mat) return;
    materials[mat] = Math.max(0, num_(r["Disponible"]));
    Object.keys(products).forEach(function (code) {
      var per = num_(r[code]);
      if (per > 0) {
        recipes[code] = recipes[code] || {};
        recipes[code][mat] = per;
      }
    });
  });

  var publicSettings = {};
  ["modo", "fecha_entrega", "tiempo_produccion", "enlace_pago", "whatsapp", "envio_ciudad_local", "envio_costo_local", "envio_nota", "mostrar_quedan_desde"]
    .forEach(function (k) { if (settings[k] !== undefined) publicSettings[k] = settings[k]; });

  return { ok: true, products: products, materials: materials, recipes: recipes, settings: publicSettings };
}

// ---------------------------------------------------------------- pedidos

function saveOrder_(body) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, error: "Hay muchas reservas en este momento. Intenta de nuevo en unos segundos." };
  try {
    var c = body.customer || {};
    var required = ["nombre", "celular", "correo", "departamento", "ciudad", "direccion"];
    for (var i = 0; i < required.length; i++) {
      if (!String(c[required[i]] || "").trim()) return { ok: false, error: "Faltan datos del pedido." };
    }

    var cat = catalog_();
    var qty = {};
    (body.items || []).forEach(function (it) {
      var code = String(it.code || "");
      var q = Math.floor(Number(it.qty) || 0);
      if (cat.products[code] && q > 0) qty[code] = Math.min(MAX_QTY, (qty[code] || 0) + q);
    });
    if (!Object.keys(qty).length) return { ok: false, error: "Tu bolsa está vacía." };

    // Validar disponibilidad por producto y por material
    var used = {};
    for (var code in qty) {
      var p = cat.products[code];
      if (!p.active || qty[code] > p.available) return noStock_(cat);
      var recipe = cat.recipes[code] || {};
      for (var mat in recipe) used[mat] = (used[mat] || 0) + recipe[mat] * qty[code];
    }
    for (var m in used) if (used[m] > (cat.materials[m] || 0)) return noStock_(cat);

    var subtotal = 0;
    for (var k in qty) subtotal += cat.products[k].price * qty[k];
    var settings = settings_();
    // Envío: valor fijo en la ciudad local, contraentrega en el resto del país.
    var local = norm_(settings.envio_ciudad_local);
    var isLocal = local && norm_(c.ciudad).indexOf(local) !== -1;
    // Todos los envíos son pago contraentrega: no se suman al total que se paga en línea.
    var shipping = 0;
    var shippingType = isLocal ? "Contraentrega · " + settings.envio_ciudad_local + " $" + num_(settings.envio_costo_local).toLocaleString("es-CO") : "Contraentrega";
    var total = subtotal;

    var sheet = SpreadsheetApp.getActive().getSheetByName(TAB.pedidos);
    var orderId = nextOrderId_(sheet);

    var photosUrl = "";
    try { photosUrl = savePhotos_(orderId, c.nombre, body.photos || [], settings); }
    catch (err) { photosUrl = "Error guardando fotos: " + err; }

    var record = {
      "ID": orderId,
      "Fecha": new Date(),
      "Estado": ESTADO_INICIAL,
      "Nombre": clean_(c.nombre),
      "Celular": phone_(c.celular),
      "Correo": clean_(c.correo),
      "Cédula": c.cedula ? phone_(c.cedula) : "",
      "Departamento": clean_(c.departamento),
      "Ciudad": clean_(c.ciudad),
      "Dirección": clean_(c.direccion),
      "Mascota": clean_(body.mascota),
      "Color de hilo": clean_(body.hilo),
      "Tipo de envío": shippingType,
      "Fotos": photosUrl,
      "Subtotal": subtotal,
      "Envío": shipping,
      "Total": total,
      "Referencia de pago": "",
      "Notas del cliente": clean_(body.notas),
      "Notas internas": "",
      "Origen": clean_(body.origen)
    };
    Object.keys(cat.products).forEach(function (code) { record[code] = qty[code] || 0; });
    appendByHeader_(sheet, record);
    SpreadsheetApp.flush();

    notify_(settings, orderId, record, qty, total);

    return {
      ok: true,
      orderId: orderId,
      subtotal: subtotal,
      shipping: shipping,
      shippingType: shippingType,
      total: total,
      paymentUrl: settings.enlace_pago || "",
      paymentLinks: Object.keys(qty).map(function (k) { return { code: k, qty: qty[k], url: cat.products[k].payUrl || "" }; })
    };
  } finally {
    lock.releaseLock();
  }
}

function noStock_(cat) {
  return { ok: false, code: "NO_STOCK", error: "Lo sentimos, alguien reservó las últimas unidades. Actualizamos tu bolsa.", catalog: cat };
}

function nextOrderId_(sheet) {
  var last = sheet.getLastRow();
  var n = 0;
  if (last > 1) {
    sheet.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) {
      var m = String(r[0]).match(/(\d+)$/);
      if (m) n = Math.max(n, Number(m[1]));
    });
  }
  return "HX-" + ("000" + (n + 1)).slice(-4);
}

function savePhotos_(orderId, nombre, photos, settings) {
  if (!photos.length) return "";
  var root = photosFolder_(settings);
  var folder = root.createFolder(orderId + " · " + clean_(nombre));
  photos.slice(0, MAX_FOTOS).forEach(function (p, i) {
    var bytes = Utilities.base64Decode(p.data);
    var name = (i + 1) + "_" + String(p.name || "foto.jpg").replace(/[^\w.\- ]/g, "");
    folder.createFile(Utilities.newBlob(bytes, p.mime || "image/jpeg", name));
  });
  return folder.getUrl();
}

function photosFolder_(settings) {
  var id = String(settings.carpeta_fotos_id || "").trim();
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* se crea abajo */ }
  }
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty("PHOTOS_FOLDER_ID");
  if (saved) {
    try { return DriveApp.getFolderById(saved); } catch (e) { /* se crea abajo */ }
  }
  var folder = DriveApp.createFolder("HORYX · Fotos de pedidos");
  props.setProperty("PHOTOS_FOLDER_ID", folder.getId());
  return folder;
}

function notify_(settings, orderId, record, qty, total) {
  var to = String(settings.correo_notificaciones || "").trim();
  if (!to) return;
  var items = Object.keys(qty).map(function (k) { return qty[k] + " × " + k; }).join("\n");
  var body = "Nuevo pedido " + orderId + "\n\n" + items + "\nTotal: $" + total.toLocaleString("es-CO") +
    "\n\nCliente: " + record["Nombre"] + "\nCelular: " + String(record["Celular"]).replace("'", "") +
    "\nCiudad: " + record["Ciudad"] + ", " + record["Departamento"] + " (envío " + record["Tipo de envío"] + ")" +
    "\nMascota: " + record["Mascota"] + (record["Color de hilo"] ? "\nHilo: " + record["Color de hilo"] : "") +
    "\nFotos: " + (record["Fotos"] || "sin fotos") + "\nNotas: " + (record["Notas del cliente"] || "-") +
    "\n\nHoja: " + SpreadsheetApp.getActive().getUrl();
  try { MailApp.sendEmail(to, "HORYX · Nuevo pedido " + orderId, body); } catch (e) { console.warn(e); }
}

// ---------------------------------------------------------------- lista de espera

function saveWaitlist_(body) {
  if (!String(body.nombre || "").trim() || !String(body.celular || "").trim()) return { ok: false, error: "Faltan datos." };
  var sheet = SpreadsheetApp.getActive().getSheetByName(TAB.espera);
  appendByHeader_(sheet, {
    "Fecha": new Date(),
    "Nombre": clean_(body.nombre),
    "Celular": phone_(body.celular),
    "Producto": clean_(body.producto),
    "Correo": clean_(body.correo),
    "Ciudad": clean_(body.ciudad),
    "Notas": clean_(body.notas),
    "Estado": "Pendiente",
    "Origen": clean_(body.origen)
  });
  var to = String(settings_().correo_notificaciones || "").trim();
  if (to) {
    var text = "Alguien quiere pedir una pieza agotada.\n\nNombre: " + clean_(body.nombre) +
      "\nCelular: " + String(body.celular || "") + "\nCorreo: " + (body.correo || "-") +
      "\nCiudad: " + (body.ciudad || "-") + "\nPieza: " + (body.producto || "-") +
      "\nQuiere pedir: " + (body.notas || "-") +
      "\n\nEscríbele por WhatsApp para tomar su pedido y confirmarle la fecha de entrega." +
      "\n\nHoja: " + SpreadsheetApp.getActive().getUrl();
    try { MailApp.sendEmail(to, "HORYX · Lista de espera: " + clean_(body.nombre), text); } catch (e) { console.warn(e); }
  }
  return { ok: true };
}

// ---------------------------------------------------------------- reservas vencidas

/** Cancela reservas "Pendiente de pago" con más horas que "horas_reserva" (libera el stock). */
function liberarReservasVencidas() {
  var settings = settings_();
  var hours = num_(settings.horas_reserva);
  if (!hours) return;
  var sheet = SpreadsheetApp.getActive().getSheetByName(TAB.pedidos);
  var data = sheet.getDataRange().getValues();
  var h = data[0];
  var cFecha = h.indexOf("Fecha"), cEstado = h.indexOf("Estado"), cNotas = h.indexOf("Notas internas");
  var limit = Date.now() - hours * 3600 * 1000;
  for (var r = 1; r < data.length; r++) {
    var f = data[r][cFecha];
    if (data[r][cEstado] === ESTADO_INICIAL && f instanceof Date && f.getTime() < limit) {
      sheet.getRange(r + 1, cEstado + 1).setValue(ESTADO_CANCELADO);
      var prev = String(data[r][cNotas] || "");
      sheet.getRange(r + 1, cNotas + 1).setValue((prev ? prev + " | " : "") + "Reserva vencida sin pago (" + hours + " h)");
    }
  }
}

/** Ejecuta una vez para revisar reservas vencidas cada hora. */
function instalarRevisionAutomatica() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "liberarReservasVencidas") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("liberarReservasVencidas").timeBased().everyHours(1).create();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("HORYX")
    .addItem("Liberar reservas vencidas ahora", "liberarReservasVencidas")
    .addItem("Activar revisión automática (cada hora)", "instalarRevisionAutomatica")
    .addToUi();
}

// ---------------------------------------------------------------- utilidades

function settings_() {
  var out = {};
  rows_(SpreadsheetApp.getActive().getSheetByName(TAB.config)).forEach(function (r) {
    var k = String(r["Clave"] || "").trim();
    if (k) out[k] = r["Valor"];
  });
  return out;
}

function rows_(sheet) {
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values.shift().map(function (h) { return String(h).trim(); });
  return values.map(function (row) {
    var o = {};
    headers.forEach(function (h, i) { if (h) o[h] = row[i]; });
    return o;
  });
}

function appendByHeader_(sheet, record) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var row = headers.map(function (h) {
    var v = record[String(h).trim()];
    return v === undefined ? "" : v;
  });
  // Primera fila vacía según la columna A (no usa getLastRow, que cuenta formatos y validaciones).
  var colA = sheet.getRange("A:A").getValues();
  var r = 1;
  while (r < colA.length && String(colA[r][0]) !== "") r++;
  sheet.getRange(r + 1, 1, 1, row.length).setValues([row]);
}

function clean_(v) {
  var s = String(v == null ? "" : v).trim().slice(0, 500);
  // Evita que un texto del cliente se interprete como fórmula.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function phone_(v) {
  // Guarda números como texto (sin perder ceros ni el +57).
  return "'" + String(v == null ? "" : v).replace(/[^\d+ ]/g, "").trim().slice(0, 20);
}

function norm_(v) {
  return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function num_(v) {
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
