# 🎸 Último Bondi — Espacio Cultural & Bufet UNPAZ

Aplicación web full-stack desarrollada para **Último Bondi**, el espacio cultural y bufet autogestivo ubicado frente a la Universidad Nacional de José C. Paz (Leandro N. Alem 4636, José C. Paz).

El sistema permite a estudiantes y docentes consultar el menú con precios populares, armar pedidos anticipados desde el celular para retirar sin filas entre cursadas, explorar la agenda cultural y gestionar catálogo y eventos desde un panel de coordinadores.

---

## ✨ Funcionalidades Principales

* **Catálogo y Menú Interactivo (`menu.html`):** Visualización de productos con filtrado por categorías, disponibilidad y búsqueda.
* **Pedido Anticipado / Carrito (`cart.js`):** Modal de pedido con cálculo de totales, notificaciones visuales (toasts) y envío directo por WhatsApp.
* **Agenda Cultural (`agenda.html`):** Grilla de recitales, ferias y encuentros culturales frente a la universidad.
* **Panel de Coordinadores (`admin.html`):** Interfaz protegida para agregar, editar o eliminar productos y eventos en tiempo real.
* **Información Institucional y Contacto (`nosotros.html`, `contacto.html`, `carta-imprimible.html`):** Historia del espacio autogestivo, ubicación, horarios, carta imprimible y acceso directo a redes y WhatsApp.

---

## 🛠️ Tecnologías Utilizadas

* **Frontend:** HTML5, CSS3 (diseño responsivo mobile-first), JavaScript Vanilla (ES6+).
* **Backend:** Node.js + Express.
* **Persistencia de Datos:** Archivos JSON estructurados consumidos mediante API REST local (`/api/products`, `/api/events`).
* **Control de Versiones:** Git & GitHub (flujo por ramas individuales y Pull Requests hacia `main`).

---

## 📂 Estructura del Proyecto

```text
tif-equipo-4/
├── public/                 # Archivos estáticos del frontend
│   ├── images/             # Logotipo, banners y fotos de productos/eventos
│   ├── scripts/            # Lógica modular (layout.js, home.js, menu.js, agenda.js, cart.js, admin.js, contact.js)
│   ├── styles/             # Hojas de estilo (style.css, admin.css)
│   └── *.html              # Vistas principales de la aplicación
├── server/                 # Servidor Node.js / Express y endpoints de la API
├── .env.example            # Variables de entorno de ejemplo
├── package.json            # Dependencias y scripts de ejecución
└── README.md               # Documentación del proyecto

Ana Luz Figueroa Leone (RamaLuz), Suyay Mambrin (ramasu), Gonzalo Aguilera (ramagonza), Yael Aimar (Ramayael) y Maximiliano Avalos (rama-maxi)