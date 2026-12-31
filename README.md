# Blanquería Mediterránea — Sistema de Gestión de Mercadería y Pedidos

Sistema web de gestión para una blanquería, desarrollado con **React + Vite + Supabase**, que permite administrar el catálogo de productos, recibir pedidos de las vendedoras, gestionar el equipo de trabajo, controlar el stock, llevar el historial de ventas y liquidar entregas por período. La autenticación se realiza con **email y contraseña** mediante Supabase Auth.

<!-- 🔗 **Demo:** https://blanqueria-mediterranea.netlify.app -->

---

## ✨ Características principales

- 🔐 **Autenticación con Supabase Auth** — Login con email y contraseña, con roles diferenciados (`admin` y `ventas`).
- 📦 **Gestión completa de mercadería** — Crear, editar y eliminar productos, con nombre, categoría, código, descripción, stock, precio y foto.
- 🖼️ **Subida de imágenes** — Almacenamiento en Supabase Storage con URLs firmadas y un input de imagen personalizado con la paleta pastel.
- 🗂️ **Categorías como tabla (soft delete)** — Las categorías viven en su propia tabla (`categorias`) con `activo` (soft delete), índice único case-insensitive y FK desde `productos.categoria_id`. Se pueden crear desde el formulario de mercadería con un botón "+ Nueva categoría". Renombrar es una sola fila; "borrar" es desactivar (los productos viejos siguen mostrando la categoría).
- 🔍 **Filtros inteligentes con bloqueo mutuo** — En Mercadería, Stock y Pedidos, el `<select>` de categoría se deshabilita cuando hay texto en la búsqueda (con aviso visual). El input de búsqueda nunca se bloquea; los filtros se combinan (AND). Al limpiar la búsqueda, el select se desbloquea.
- 🛒 **Catálogo para vendedoras** — Vista de pedidos con selector de cantidades, validación contra stock y carrito lateral con total en tiempo real.
- 📦 **Descuento atómico de stock** — Función `crear_pedido` en PostgreSQL que descuenta stock dentro de una transacción con `FOR UPDATE`, evitando condiciones de carrera.
- 📱 **Aviso por WhatsApp** — Al enviar un pedido, se genera un enlace `wa.me` con el resumen para notificar a la administradora.
- 📋 **Pedidos recibidos** — Panel de admin para ver pedidos, cambiar estado (`pendiente` → `preparado` → `entregado`), editar y borrar. Incluye paginación de 4 tarjetas por página y tabla de entregados.
- 📜 **Historial de ventas (vendedora)** — Página `/mis-pedidos` con tabla de pedidos propios, filtro por período (mes calendario) y estado, paginación de 10, y exportación a PDF con jsPDF + autoTable.
- 💰 **Liquidación por período** — Cálculo de subtotal bruto, ganancia de la vendedora (25% base, 30% si supera $1.000.000), neto admin, total entregado y saldo pendiente. Visible tanto para admin (en `PedidosRecibidos`) como para vendedora (en `MisPedidos`).
- 💸 **Entregas / pagos parciales** — Tabla `entregas_vendedora` con CRUD desde el panel admin: fecha, método (`transferencia` / `efectivo`), monto, nota. La vendedora las ve en modo lectura.
- 🧾 **Detalle de pedido** — Modal con desglose de ítems: cantidad, producto, precio unitario y subtotal, más total del pedido.
- 📄 **Exportar PDF del historial** — Generación de PDF con encabezado, bloque de liquidación, tabla de pedidos, tabla de entregas y paginación. Usa `jsPDF` + `jspdf-autotable`.
- 👥 **Gestión de equipo** — Alta de vendedoras desde el panel de admin mediante Edge Functions que crean usuarios en Supabase Auth con rol `ventas`. Incluye campo `telefono` opcional, ver detalles, editar y restaurar (soft delete).
- 🛡️ **Manejo de errores amigable** — Detección de email duplicado al crear vendedora, con mensaje claro en español.
- 🧩 **AppHeader reutilizable** — Componente único para el header con marca y botón "Salir", usado en todas las páginas admin y vendedora.
- 🎨 **Arquitectura CSS escalable** — Organización basada en triángulo invertido y Atomic Design (base → atoms → molecules → organisms → templates → pages → utilities), con encapsulamiento por página (`body:has(.contenedor)`) para evitar colisiones.
- ⚡ **Enrutamiento completo** — Navegación con React Router DOM y rutas protegidas por rol.
- 🧩 **Componentes reutilizables** — `ProductImage`, `BackButton`, `Footer`, `SelectCustom` (predictivo), `AppHeader`, `ModalDetallePedido`, `ModalRegistrarEntrega`, `ModalNuevaCategoria`, `usePagination`.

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
| React 18                | UI y componentes                              |
| Vite                    | Build tool y desarrollo                       |
| React Router DOM        | Enrutamiento de la aplicación                 |
| Supabase                | Base de datos PostgreSQL, autenticación y Storage |
| Supabase Auth           | Login con email y contraseña                  |
| Supabase Edge Functions | Creación/edición/borrado de vendedoras desde el panel de admin |
| Supabase Storage        | Almacenamiento de imágenes de productos       |
| PostgreSQL              | Base de datos relacional con RLS              |
| jsPDF + jspdf-autotable | Generación de PDF del historial de ventas     |
| CSS3                    | Estilos con arquitectura triángulo invertido + Atomic Design |
| Netlify                 | Deploy del frontend y redirects SPA           |

---

## 📊 Base de Datos


PostgreSQL mediante **Supabase**, utilizando **7 tablas relacionales**, **3 funciones RPC** y **Row Level Security (RLS)** para garantizar que cada usuario solo pueda acceder a la información que le corresponde.

| Tabla                   | Propósito                                                         |
| ----------------------- | ----------------------------------------------------------------- |
| `profiles`              | Extiende `auth.users` con nombre, rol (`admin` o `ventas`), email, activo y teléfono |
| `productos`             | Catálogo de mercadería con stock, precio, categoría (TEXT legacy), `categoria_id` (FK), código e imagen |
| `categorias`            | Catálogo de categorías con `nombre`, `activo` (soft delete), `orden` e índice único case-insensitive |
| `pedidos`               | Cabecera de cada pedido con vendedora (snapshot TEXT), `vendedora_id` (FK), nota, estado, total y fecha |
| `pedido_items`          | Detalle de cada pedido (snapshot de nombre, precio y cantidad)    |
| `entregas_vendedora`    | Pagos parciales de vendedoras al admin: fecha, método, monto, nota, `pedido_id` nullable |
| `vendedoras_autorizadas`| Emails autorizados para el hook `Before User Created` (opcional)  |

### Funciones RPC

| Función              | Propósito                                                          |
| -------------------- | ------------------------------------------------------------------ |
| `crear_pedido`       | Descuenta stock atómicamente con `FOR UPDATE`, inserta pedido + items, devuelve `pedidoId` y `stocks` actualizados |
| `actualizar_pedido`  | Edita cantidades de ítems y ajusta stock por diferencia (solo admin) |
| `cancelar_pedido`    | Devuelve stock de todos los ítems y borra el pedido (solo admin)   |

### Migraciones

| Archivo                          | Propósito                                                       |
| -------------------------------- | --------------------------------------------------------------- |
| `schema.sql`                     | Schema consolidado (idempotente)                                |
| `0008_entregas_vendedora.sql`    | Tabla `entregas_vendedora` + índices + RLS + GRANT              |
| `0009_categorias.sql`            | Tabla `categorias` + índice único + FK `productos.categoria_id` + backfill |
| `0010_telefono_profiles.sql`     | Columna `telefono` en `profiles`                                |

> 📌 **Nota:** La tabla `vendedoras_autorizadas` y el hook `Before User Created` son opcionales. Se usan para restringir quién puede registrarse si en el futuro se habilita el signup público. En el flujo actual, las vendedoras se crean desde `/equipo` vía Edge Function con `service_role`.

---

## 🚀 Flujo del Sistema

### 🛒 Envío de pedido (vendedora)

```text

Vendedora inicia sesión con email y contraseña
        ↓
Ve el catálogo agrupado por categoría (mutuamente bloqueados)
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
Los pedidos entregados pasan al "Registro de entregas" (tabla paginada)
        ↓
Filtra por equipo + período (mes calendario) para ver liquidación:
  subtotal bruto, ganancia vendedora (25%/30%), neto admin,
  total entregado y saldo pendiente
        ↓
Registra entregas parciales (fecha, método, monto, nota)

```

### 💰 Liquidación y entregas

```text

Admin selecciona un equipo en "Registro de entregas"
        ↓
Elige período (mes calendario, por defecto el actual)
        ↓
Ve cards: Subtotal bruto | Ganancia vendedora | Neto admin | Total entregado | Saldo pendiente
        ↓
Click en "+ Registrar entrega" → modal con fecha, método, monto, nota
        ↓
La entrega aparece en la tabla y las cards se recalculan
        ↓
Puede editar o borrar entregas existentes
        ↓
La vendedora ve lo mismo (solo lectura) en /mis-pedidos

```

### 📜 Historial de ventas (vendedora)

```text

Vendedora va a /mis-pedidos desde el botón en /pedidos
        ↓
Ve cards de liquidación del período (Total vendido, Ganancia estimada,
  A pagar al admin, Entregas realizadas, Saldo pendiente)
        ↓
Filtra por período (mes) y estado (todos/pendiente/preparado/entregado)
        ↓
Ve tabla de pedidos paginada de 10
        ↓
Click en "Ver detalle" → modal con desglose de ítems (cantidad, producto,
  precio unitario, subtotal)
        ↓
Ve tabla de entregas registradas (solo lectura)
        ↓
Click en "Exportar PDF" → descarga PDF con liquidación, pedidos y entregas

```

### 🗂️ Categorías (admin)

```text

Admin va a /mercaderia
        ↓
En el formulario de producto, el campo Categoría es un <select>
  con las categorías activas
        ↓
Click en "+ Nueva" → modal "Nueva categoría"
        ↓
Escribe nombre → Crear → la categoría se agrega al select y se selecciona
        ↓
El producto se guarda con categoria_id (UUID), no con texto libre
        ↓
En /stock y /pedidos, el filtro de categoría usa categoria_id
        ↓
Al escribir en búsqueda, el select de categoría se bloquea (con aviso)

```

### 👥 Alta de vendedoras (admin)

```text

Admin completa el formulario en /equipo (nombre, email, teléfono opcional, contraseña)
        ↓
El frontend chequea si el email ya existe en profiles (feedback inmediato)
        ↓
Si no existe, invoca la Edge Function crear-vendedora
        ↓
La función verifica que el JWT sea de un admin
        ↓
Usa service_role para llamar a auth.admin.createUser() con user_metadata
  (nombre, rol: 'ventas', telefono)
        ↓
El trigger handle_new_user crea el perfil con rol 'ventas' y telefono
        ↓
La vendedora aparece en la lista y puede iniciar sesión
        ↓
Admin puede ver detalles, editar (nombre, email, teléfono) o borrar/restaurar

```

### 📂 Estructura del Proyecto

```text

/
├── src/
│   ├── assets/          # Imágenes y recursos estáticos
│   ├── components/      # Componentes reutilizables
│   │   ├── AppHeader.jsx
│   │   ├── BackButton.jsx
│   │   ├── Footer.jsx
│   │   ├── ModalDetallePedido.jsx
│   │   ├── ModalDetallesVendedora.jsx
│   │   ├── ModalEditarVendedora.jsx
│   │   ├── ModalNuevaCategoria.jsx
│   │   ├── ModalRegistrarEntrega.jsx
│   │   ├── ProductImage.jsx
│   │   └── SelectCustom.jsx
│   ├── context/         # AuthContext y AuthContextProvider
│   ├── hooks/           # useAuth, useRol, usePagination
│   ├── lib/
│   │   ├── supabase.js
│   │   ├── productos.js
│   │   ├── categorias.js
│   │   └── comisiones.js      # Cálculo de tasa, liquidación, rango de mes
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Panel.jsx
│   │   ├── Mercaderia.jsx
│   │   ├── Stock.jsx
│   │   ├── Pedidos.jsx
│   │   ├── PedidosRecibidos.jsx
│   │   ├── MisPedidos.jsx
│   │   ├── Equipo.jsx
│   │   └── NotFound.jsx
│   ├── routes/
│   │   ├── AppRouter.jsx
│   │   └── ProtectedRoute.jsx
│   ├── services/
│   │   ├── entregasService.js
│   │   ├── categoriasService.js
│   │   └── historialVentasService.js
│   ├── styles/          # Arquitectura triángulo invertido + Atomic Design
│   │   ├── base/        # reset, variables, global
│   │   ├── atoms/       # button, input, label, card
│   │   ├── molecules/   # form-field, login-form
│   │   ├── organisms/   # login-hero, navbar, footer, modal-entrega, modal-nueva-categoria, modal-detalle-pedido
│   │   ├── templates/   # auth-layout, app-layout
│   │   ├── pages/       # login, panel, mercaderia, stock, pedidos, pedidos-recibidos, mis-pedidos, equipo
│   │   └── utilities/   # responsive
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   ├── functions/
│   │   ├── crear-vendedora/        # Alta de vendedoras (service_role)
│   │   ├── actualizar-vendedora/   # Edición de vendedoras
│   │   ├── borrar-vendedora/       # Soft delete de vendedoras
│   │   └── restaurar-vendedora/    # Restaurar vendedoras
│   ├── migrations/
│   │   ├── 0008_entregas_vendedora.sql
│   │   ├── 0009_categorias.sql
│   │   └── 0010_telefono_profiles.sql
│   ├── config.toml
│   └── schema.sql       # Schema consolidado (idempotente)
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