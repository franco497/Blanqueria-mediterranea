# Blanquería Mediterránea — Sistema de Gestión de Mercadería y Pedidos

Sistema web de gestión para una blanquería, desarrollado con **React + Vite + Supabase**, que permite administrar el catálogo de productos, recibir pedidos de las vendedoras y gestionar el equipo de trabajo. La autenticación se realiza con **email y contraseña** mediante Supabase Auth.

<!-- 🔗 **Demo:** https://blanqueria-mediterranea.netlify.app -->

---

## ✨ Características principales

- 🔐 **Autenticación con Supabase Auth** — Login con email y contraseña, con roles diferenciados (`admin` y `ventas`).
- 📦 **Gestión completa de mercadería** — Crear, editar y eliminar productos, con nombre, categoría, código, descripción, stock, precio y foto.
- 🖼️ **Subida de imágenes** — Almacenamiento en Supabase Storage con URLs firmadas y un input de imagen personalizado con la paleta pastel.
- 🗂️ **Filtro y paginación** — Filtro por categoría y paginador de 6 productos por página, tanto en mercadería como en el catálogo de pedidos.
- 🛒 **Catálogo para vendedoras** — Vista de pedidos con selector de cantidades, validación contra stock y carrito lateral con total en tiempo real.
- 📦 **Descuento atómico de stock** — Función `crear_pedido` en PostgreSQL que descuenta stock dentro de una transacción con `FOR UPDATE`, evitando condiciones de carrera.
- 📱 **Aviso por WhatsApp** — Al enviar un pedido, se genera un enlace `wa.me` con el resumen para notificar a la administradora.
- 📋 **Pedidos recibidos** — Panel de admin para ver pedidos, cambiar estado (`pendiente` → `preparado` → `entregado`), editar y borrar.
- 📜 **Historial de entregas** — Sección separada con los pedidos ya entregados, del más reciente al más viejo.
- 👥 **Gestión de equipo** — Alta de vendedoras desde el panel de admin mediante una Edge Function que crea usuarios en Supabase Auth con rol `ventas`, con autocompletado en los inputs.
- 🎨 **Arquitectura CSS escalable** — Organización basada en triángulo invertido y Atomic Design (base → atoms → molecules → organisms → templates → pages → utilities), con encapsulamiento por página (`body:has(.contenedor)`) para evitar colisiones.
- 📱 **Mobile First** — Diseño responsive optimizado para móviles, tablets y escritorio.
- ⚡ **Enrutamiento completo** — Navegación con React Router DOM y rutas protegidas por rol.
- 🧩 **Componentes reutilizables** — `ProductImage`, `BackButton`, `Footer`, `SelectCustom` (predictivo), `usePagination`.

---

## 📸 Capturas de pantalla
<!-- 
### 🔐 Login

![Pantalla de login](./screenshots/01-login.png)

### 📊 Panel de administración

![Panel de admin](./screenshots/02-panel.png)

### 📦 Mercadería

![Vista de mercadería](./screenshots/03-mercaderia.png)

### 🛒 Catálogo de pedidos (vendedora)

![Catálogo de pedidos](./screenshots/04-pedidos.png)

### 📋 Pedidos recibidos (admin)

![Pedidos recibidos](./screenshots/05-pedidos-recibidos.png)

### 👥 Equipo

![Gestión de equipo](./screenshots/06-equipo.png) -->

---

## 🛠️ Stack Tecnológico

| Tecnología              | Uso                                           |
| ----------------------- | --------------------------------------------- |
| React 19                | UI y componentes                              |
| Vite                    | Build tool y desarrollo                       |
| React Router DOM        | Enrutamiento de la aplicación                 |
| Supabase                | Base de datos PostgreSQL, autenticación y Storage |
| Supabase Auth           | Login con email y contraseña                  |
| Supabase Edge Functions | Creación de vendedoras desde el panel de admin |
| Supabase Storage        | Almacenamiento de imágenes de productos       |
| PostgreSQL              | Base de datos relacional con RLS              |
| CSS3                    | Estilos con arquitectura triángulo invertido + Atomic Design |
| Netlify                 | Deploy del frontend y redirects SPA           |

---

## 📊 Base de Datos

PostgreSQL mediante **Supabase**, utilizando **5 tablas relacionales** y **Row Level Security (RLS)** para garantizar que cada usuario solo pueda acceder a la información que le corresponde.

| Tabla                   | Propósito                                                         |
| ----------------------- | ----------------------------------------------------------------- |
| profiles                | Extiende `auth.users` con nombre y rol (`admin` o `ventas`)       |
| productos               | Catálogo de mercadería con stock, precio, categoría e imagen      |
| pedidos                 | Cabecera de cada pedido con vendedora, nota, estado y fecha       |
| pedido_items            | Detalle de cada pedido (snapshot de nombre, precio y cantidad)    |
| vendedoras_autorizadas  | Emails autorizados para el hook `Before User Created` (opcional)  |

> 📌 **Nota:** La tabla `vendedoras_autorizadas` y el hook `Before User Created` son opcionales. Se usan para restringir quién puede registrarse si en el futuro se habilita el signup público. En el flujo actual, las vendedoras se crean desde `/equipo` vía Edge Function con `service_role`.

---

## 🚀 Flujo del Sistema

### 🛒 Envío de pedido (vendedora)

```text

Vendedora inicia sesión con email y contraseña
        ↓
Ve el catálogo agrupado por categoría
        ↓
Selecciona cantidades (validadas contra stock)
        ↓
Escribe una nota opcional
        ↓
Clic en "Enviar pedido"
        ↓
Se llama a la función RPC crear_pedido(_nota, _items)
        ↓
La función descuenta stock atómicamente con FOR UPDATE
        ↓
Inserta el pedido y sus items en una transacción
        ↓
Se genera un enlace wa.me con el resumen
        ↓
La vendedora puede notificar a la admin por WhatsApp

```

### 📋 Gestión de pedidos (admin)

```text

Admin inicia sesión con email y contraseña
        ↓
Ve el panel con las secciones: Mercadería, Pedidos recibidos, Equipo
        ↓
En "Pedidos recibidos" ve los pedidos pendientes y en preparación
        ↓
Puede cambiar el estado: pendiente → preparado → entregado
        ↓
Puede editar la vendedora o la nota del pedido
        ↓
Puede borrar el pedido (con confirmación)
        ↓
Los pedidos entregados pasan al "Registro de entregas"

```

### 👥 Alta de vendedoras (admin)

```text

Admin completa el formulario en /equipo (nombre, email, contraseña)
        ↓
El frontend invoca la Edge Function crear-vendedora
        ↓
La función verifica que el JWT sea de un admin
        ↓
Usa service_role para llamar a auth.admin.createUser()
        ↓
El trigger handle_new_user crea el perfil con rol 'ventas'
        ↓
La vendedora aparece en la lista y puede iniciar sesión

```

### 📂 Estructura del Proyecto

```text

/
├── src/
│   ├── assets/          # Imágenes y recursos estáticos
│   ├── components/      # Componentes reutilizables (ProductImage, BackButton, Footer, SelectCustom)
│   ├── context/         # AuthContext y AuthContextProvider
│   ├── hooks/           # useAuth, useRol, usePagination
│   ├── lib/             # supabase.js, productos.js, categorias.js
│   ├── pages/           # Login, Panel, Mercaderia, Pedidos, PedidosRecibidos, Equipo, NotFound
│   ├── routes/          # AppRouter y ProtectedRoute
│   ├── styles/          # Arquitectura triángulo invertido + Atomic Design
│   │   ├── base/        # reset, variables, global
│   │   ├── atoms/       # button, input, label, card
│   │   ├── molecules/   # form-field, login-form
│   │   ├── organisms/   # login-hero, navbar, footer
│   │   ├── templates/   # auth-layout, app-layout
│   │   ├── pages/       # login, panel, mercaderia, pedidos, pedidos-recibidos, equipo
│   │   └── utilities/   # responsive
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   ├── functions/
│   │   └── crear-vendedora/  # Edge Function para alta de vendedoras
│   ├── config.toml      # Configuración de Supabase CLI (puertos locales)
│   └── schema.sql       # Schema consolidado de la base de datos
├── public/
│   ├── _redirects       # Redirect SPA para Netlify
│   └── login-hero.jpg   # Imagen del hero del login y marca de agua
├── package.json
├── vite.config.js
└── netlify.toml         # (opcional) configuración de deploy

```

### 🧪 Entornos

El proyecto está configurado para trabajar con dos entornos de Supabase:

Entorno	Backend	Variables de entorno:

Local	        Supabase CLI + Docker	        .env.local
Producción	Supabase Cloud + Netlify	Variables en Netlify UI

### 🚀 Instalación y desarrollo local

Requisitos
Node.js 18+
Docker Desktop
Supabase CLI

### 🌐 Deploy en producción

Crear el proyecto en Supabase Cloud y aplicar el schema.sql en el SQL Editor.
Crear el bucket productos en Storage (público) y las políticas.
Desplegar la Edge Function.


### 📖 Referencias bibliográficas

El gran libro de HTML5, CSS3 y Javascript
Juan Diego Gauchat
Guía completa sobre las tecnologías fundamentales del desarrollo web moderno.

Eloquent JavaScript (JavaScript Elocuente)
Marijn Haverbeke
Libro moderno y práctico que cubre desde fundamentos hasta temas avanzados del lenguaje. Disponible gratuitamente en línea, con enfoque en código claro y eficiente.


### 📝 Licencia
Proyecto desarrollado con fines educativos y de portafolio.