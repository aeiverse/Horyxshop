/*
 * HORYX · Configuración de la tienda
 * ---------------------------------------------------------------
 * Todo lo que normalmente vas a cambiar está aquí.
 * Cuando la hoja de Google (Apps Script) está conectada, los precios,
 * el stock, el envío y el enlace de pago se leen desde la hoja y
 * reemplazan los valores de respaldo de este archivo.
 */
window.HORYX_CONFIG = {
  // URL de la app web de Google Apps Script (termina en /exec).
  // Vacío = la tienda funciona con los datos de respaldo de abajo y
  // los pedidos se envían por WhatsApp.
  appsScriptUrl: "https://script.google.com/macros/s/AKfycbytcPWg47fZYdDT87tAi9Qf3Kg3jrmi1y5b6TLsFQoC54tVCKE6n8bhQN3LSjUyxn0vcw/exec",

  // Enlace de pago general (opcional, se usa si un producto no tiene el suyo).
  paymentUrl: "",

  // Enlace de pago Nequi (Wompi) de cada producto. Con la hoja conectada,
  // la columna "Enlace de pago" de la pestaña Productos tiene prioridad.
  payLinks: {
    "Collar":          "https://checkout.nequi.wompi.co/l/6TSuqW",
    "Pulsera 1 dije":  "https://checkout.nequi.wompi.co/l/H4P1S8",
    "Pulsera 2 dijes": "https://checkout.nequi.wompi.co/l/z3KLMW",
    "Pulsera 3 dijes": "https://checkout.nequi.wompi.co/l/U5FvAH",
    "Set Recuerdo":    "https://checkout.nequi.wompi.co/l/ANLfDT"
  },

  // WhatsApp del negocio, con indicativo y sin "+".
  whatsapp: "573145123190",

  instagram: "horyxshop",
  email: "",

  // "preventa" o "tienda"
  mode: "preventa",
  deliveryDate: "18 de diciembre",
  turnaround: "5 a 7 días hábiles", // se usa cuando mode = "tienda"

  // Se muestra "Quedan X" cuando el disponible es igual o menor a esto.
  lowStockThreshold: 5,

  // Envío: siempre pago contraentrega. Valor fijo en la ciudad local; resto del país según el destino.
  shipping: {
    localCity: "Manizales",
    localCost: 6000,
    note: "Todos los envíos son pago contraentrega: lo pagas al recibir tu paquete."
  },

  // Catálogo de respaldo (precios en COP). Los códigos deben coincidir
  // con la columna "Código" de la pestaña Productos de la hoja.
  products: {
    "Collar":          { price: 47900, available: 15, active: true },
    "Pulsera 1 dije":  { price: 47900, available: 35, active: true },
    "Pulsera 2 dijes": { price: 57800, available: 17, active: true },
    "Pulsera 3 dijes": { price: 67700, available: 11, active: true },
    "Set Recuerdo":    { price: 85900, available: 11, active: true }
  },

  // Materiales que limitan la producción y cuánto usa cada producto
  // (respaldo; con la hoja conectada se usan todos los materiales de la hoja).
  materials: {
    "Cadena collar": 15,
    "Dije manilla 12mm": 35,
    "Caja empaque": 35,
    "Sticker logo": 33
  },
  recipes: {
    "Collar":          { "Cadena collar": 1, "Caja empaque": 1, "Sticker logo": 1 },
    "Pulsera 1 dije":  { "Dije manilla 12mm": 1, "Caja empaque": 1, "Sticker logo": 1 },
    "Pulsera 2 dijes": { "Dije manilla 12mm": 2, "Caja empaque": 1, "Sticker logo": 1 },
    "Pulsera 3 dijes": { "Dije manilla 12mm": 3, "Caja empaque": 1, "Sticker logo": 1 },
    "Set Recuerdo":    { "Cadena collar": 1, "Dije manilla 12mm": 1, "Caja empaque": 1, "Sticker logo": 1 }
  }
};
