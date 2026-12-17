-- ============================================================
-- Blanquería Mediterránea — Schema consolidado
-- Ejecutar en Supabase SQL Editor (idempotente)
-- ============================================================

-- ------------------------------------------------------------
-- 1. PROFILES (extiende auth.users)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL DEFAULT '',
  rol TEXT NOT NULL DEFAULT 'ventas' CHECK (rol IN ('admin','ventas')),
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Si la tabla ya existía sin la columna email, agregarla
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;

-- Copiar el email de auth.users a profiles para los usuarios existentes
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND p.email IS NULL;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "perfiles_select" ON public.profiles;
CREATE POLICY "perfiles_select" ON public.profiles
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- Trigger: crear profile al crear usuario en Auth (con email)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nombre, rol, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'rol', 'ventas'),
    NEW.email
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- 2. PRODUCTOS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.productos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL DEFAULT 'Sin categoría',
  codigo TEXT,
  stock INTEGER NOT NULL DEFAULT 0,
  precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  imagen_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS categoria TEXT NOT NULL DEFAULT 'Sin categoría';
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS codigo TEXT;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.productos TO authenticated;
GRANT ALL ON public.productos TO service_role;

ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "productos_select" ON public.productos;
CREATE POLICY "productos_select" ON public.productos
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "productos_write_admin" ON public.productos;
CREATE POLICY "productos_write_admin" ON public.productos
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'));

-- ------------------------------------------------------------
-- 3. PEDIDOS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendedora TEXT NOT NULL DEFAULT 'Vendedoras',
  vendedora_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  nota TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','preparado','entregado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS vendedora_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pedidos TO authenticated;
GRANT ALL ON public.pedidos TO service_role;

ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pedidos_select" ON public.pedidos;
CREATE POLICY "pedidos_select" ON public.pedidos
  FOR SELECT TO authenticated
  USING (
    vendedora_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin')
  );

DROP POLICY IF EXISTS "pedidos_insert" ON public.pedidos;
CREATE POLICY "pedidos_insert" ON public.pedidos
  FOR INSERT TO authenticated
  WITH CHECK (vendedora_id = auth.uid());

DROP POLICY IF EXISTS "pedidos_update_admin" ON public.pedidos;
CREATE POLICY "pedidos_update_admin" ON public.pedidos
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'));

DROP POLICY IF EXISTS "pedidos_delete_admin" ON public.pedidos;
CREATE POLICY "pedidos_delete_admin" ON public.pedidos
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'));

-- ------------------------------------------------------------
-- 4. PEDIDO_ITEMS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pedido_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  producto_id UUID REFERENCES public.productos(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL,
  precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  cantidad INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_pedido_items_pedido ON public.pedido_items(pedido_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pedido_items TO authenticated;
GRANT ALL ON public.pedido_items TO service_role;

ALTER TABLE public.pedido_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "items_select" ON public.pedido_items;
CREATE POLICY "items_select" ON public.pedido_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.id = pedido_id
      AND (
        p.vendedora_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin')
      )
  ));

DROP POLICY IF EXISTS "items_insert" ON public.pedido_items;
CREATE POLICY "items_insert" ON public.pedido_items
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.id = pedido_id AND p.vendedora_id = auth.uid()
  ));

-- ------------------------------------------------------------
-- 5. FUNCIÓN crear_pedido (descuenta stock atómicamente)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crear_pedido(_nota text, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _pedido uuid;
  _item jsonb;
  _prod record;
  _cant int;
  _uid uuid := auth.uid();
  _nombre text;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'El pedido está vacío';
  END IF;

  SELECT nombre INTO _nombre FROM public.profiles WHERE id = _uid;

  INSERT INTO public.pedidos (vendedora_id, vendedora, nota)
  VALUES (_uid, COALESCE(_nombre, 'Vendedora'), COALESCE(_nota, ''))
  RETURNING id INTO _pedido;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _cant := (_item->>'cantidad')::int;
    IF _cant IS NULL OR _cant <= 0 THEN CONTINUE; END IF;

    SELECT id, nombre, precio, stock INTO _prod
    FROM public.productos
    WHERE id = (_item->>'producto_id')::uuid
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Un producto del pedido ya no existe';
    END IF;
    IF _prod.stock < _cant THEN
      RAISE EXCEPTION 'No hay stock suficiente de "%": quedan %', _prod.nombre, _prod.stock;
    END IF;

    UPDATE public.productos
    SET stock = stock - _cant, updated_at = now()
    WHERE id = _prod.id;

    INSERT INTO public.pedido_items (pedido_id, producto_id, nombre, precio, cantidad)
    VALUES (_pedido, _prod.id, _prod.nombre, _prod.precio, _cant);
  END LOOP;

  RETURN _pedido;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.crear_pedido(text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.crear_pedido(text, jsonb) TO authenticated;

-- ------------------------------------------------------------
-- 6. VENDEDORAS AUTORIZADAS (para hook Before User Created)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vendedoras_autorizadas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vendedoras_autorizadas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "autorizadas_admin" ON public.vendedoras_autorizadas;
CREATE POLICY "autorizadas_admin" ON public.vendedoras_autorizadas
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND rol = 'admin'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendedoras_autorizadas TO authenticated;

-- Función del hook (opcional para demo)
CREATE OR REPLACE FUNCTION public.hook_restringir_signup(event JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _email TEXT;
  _autorizado BOOLEAN;
BEGIN
  _email := event->'user'->>'email';

  SELECT EXISTS (
    SELECT 1 FROM public.vendedoras_autorizadas WHERE email = _email
  ) INTO _autorizado;

  IF NOT _autorizado THEN
    RETURN jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 400,
        'message', 'Email no autorizado para ingresar.'
      )
    );
  END IF;

  RETURN '{}'::jsonb;
END;
$$;

-- ------------------------------------------------------------
-- 7. STORAGE (bucket productos)
-- ------------------------------------------------------------
-- El bucket se crea desde el Dashboard (Storage → New bucket → "productos", público)
-- Estas políticas asumen que el bucket ya existe.

-- SELECT: cualquiera puede ver las imágenes (bucket público)
DROP POLICY IF EXISTS "productos bucket select" ON storage.objects;
CREATE POLICY "productos bucket select" ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'productos');

-- INSERT: solo usuarios autenticados (admin o ventas) pueden subir
DROP POLICY IF EXISTS "productos bucket insert" ON storage.objects;
CREATE POLICY "productos bucket insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'productos');

-- UPDATE: solo autenticados
DROP POLICY IF EXISTS "productos bucket update" ON storage.objects;
CREATE POLICY "productos bucket update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'productos') WITH CHECK (bucket_id = 'productos');

-- DELETE: solo autenticados
DROP POLICY IF EXISTS "productos bucket delete" ON storage.objects;
CREATE POLICY "productos bucket delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'productos');

-- Políticas con nombres alternativos (compatibilidad con versiones anteriores)
DROP POLICY IF EXISTS "permitir_subida_productos" ON storage.objects;
CREATE POLICY "permitir_subida_productos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'productos');

DROP POLICY IF EXISTS "permitir_lectura_productos" ON storage.objects;
CREATE POLICY "permitir_lectura_productos" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'productos');

DROP POLICY IF EXISTS "permitir_update_productos" ON storage.objects;
CREATE POLICY "permitir_update_productos" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'productos') WITH CHECK (bucket_id = 'productos');

DROP POLICY IF EXISTS "permitir_delete_productos" ON storage.objects;
CREATE POLICY "permitir_delete_productos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'productos');

-- ------------------------------------------------------------
-- 8. LIMPIEZA: tabla vendedoras obsoleta (migrada a profiles)
-- ------------------------------------------------------------
DROP TABLE IF EXISTS public.vendedoras;

-- ------------------------------------------------------------
-- 9. NOTA: Creación del bucket productos
-- ------------------------------------------------------------
-- El bucket se crea desde el Dashboard (Storage → New bucket → "productos", público).
-- O por SQL:
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('productos', 'productos', true)
-- ON CONFLICT (id) DO NOTHING;

-- Dar permisos completos a service_role sobre profiles
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

-- 1. Agregar columna activo a profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;

-- 2. Actualizar el trigger para que los nuevos perfiles sean activos
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nombre, rol, email, activo)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'rol', 'ventas'),
    NEW.email,
    true
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;