/*
 * HORYX · Configuración de la tienda
 * ---------------------------------------------------------------
 * Todo lo que normalmente vas a cambiar está aquí.
 * Cuando la hoja de Google (Apps Script) está conectada, los precios,
 * el stock y el estado de cada producto se leen desde la hoja y
 * reemplazan los valores de respaldo de este archivo.
 */
window.HORYX_CONFIG = {
  // URL de la app web de Google Apps Script (termina en /exec).
  // Vacío = la tienda funciona con los datos de respaldo de abajo y
  // los pedidos se envían por WhatsApp.
  appsScriptUrl: "",

  // Enlace de pago de Nequi Negocios.
  paymentUrl: "",

  // WhatsApp del negocio, con indicativo y sin "+" (ej. 573001234567).
  whatsapp: "",

  instagram: "",
  email: "",

  // "preventa" o "tienda"
  mode: "preventa",
  deliveryDate: "15 de diciembre",
  turnaround: "5 a 7 días hábiles", // se usa cuando mode = "tienda"

  // Se muestra "Quedan X" cuando el disponible es igual o menor a esto.
  lowStockThreshold: 5,

  shipping: {
    cost: 0,
    label: "Envío",
    note: "Te confirmamos el valor del envío por WhatsApp según tu ciudad."
  },

  // Fotos / videos del hero. type: "image" | "video" | "placeholder"
  hero: [
    { type: "placeholder", caption: "Tu foto se convierte en recuerdo" },
    { type: "placeholder", caption: "Cada dije se graba a mano" },
    { type: "placeholder", caption: "Empacado para guardarse para siempre" }
  ],

  // Catálogo de respaldo (precios en COP). Los códigos deben coincidir
  // con la columna "Código" de la pestaña Productos de la hoja.
  products: {
    "Collar":          { price: 49900, available: 15, active: true },
    "Pulsera 1 dije":  { price: 49900, available: 15, active: true },
    "Pulsera 2 dijes": { price: 59800, available: 15, active: true },
    "Pulsera 3 dijes": { price: 69700, available: 15, active: true },
    "Set Recuerdo":    { price: 99900, available: 15, active: true }
  },

  // Materiales disponibles y cuánto usa cada producto (respaldo).
  // Sirve para que el carrito no deje pedir más de lo que se puede hacer
  // (por ejemplo, collares y sets comparten las mismas cadenas).
  materials: {
    "Cadena collar": 15,
    "Pulsera base": 15,
    "Dije": 60,
    "Caja": 35
  },
  recipes: {
    "Collar":          { "Cadena collar": 1, "Dije": 1, "Caja": 1 },
    "Pulsera 1 dije":  { "Pulsera base": 1, "Dije": 1, "Caja": 1 },
    "Pulsera 2 dijes": { "Pulsera base": 1, "Dije": 2, "Caja": 1 },
    "Pulsera 3 dijes": { "Pulsera base": 1, "Dije": 3, "Caja": 1 },
    "Set Recuerdo":    { "Cadena collar": 1, "Pulsera base": 1, "Dije": 4, "Caja": 1 }
  }
};
