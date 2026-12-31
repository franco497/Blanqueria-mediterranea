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
  activo BOOLEAN NOT NULL DEFAULT true,
  telefono TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Si la tabla ya existía sin las columnas nuevas, agregarlas
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telefono TEXT;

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

-- Trigger: crear profile al crear usuario en Auth (con email, activo y telefono)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nombre, rol, email, activo, telefono)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'rol', 'ventas'),
    NEW.email,
    true,
    NULLIF(TRIM(NEW.raw_user_meta_data->>'telefono'), '')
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
  vendedora TEXT NOT NULL DEFAULT 'Vendedora',
  vendedora_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  nota TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','preparado','entregado')),
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS vendedora_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS total NUMERIC(12,2) NOT NULL DEFAULT 0;

-- Migrar el total de los pedidos existentes
UPDATE public.pedidos p
SET total = COALESCE((
  SELECT SUM(cantidad * precio)
  FROM public.pedido_items
  WHERE pedido_id = p.id
), 0);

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
-- 5. FUNCIÓN crear_pedido (descuenta stock y devuelve pedidoId + stocks)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.crear_pedido(text, jsonb);

CREATE OR REPLACE FUNCTION public.crear_pedido(_nota text, _items jsonb)
RETURNS jsonb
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
  _stocks jsonb := '[]'::jsonb;
  _total numeric := 0;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF jsonb_typeof(_items) <> 'array' THEN
    RAISE EXCEPTION 'Los items deben ser un array';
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

    _total := _total + (_prod.precio * _cant);

    _stocks := _stocks || jsonb_build_object(
      'producto_id', _prod.id,
      'stock_restante', _prod.stock - _cant
    );
  END LOOP;

  UPDATE public.pedidos SET total = _total WHERE id = _pedido;

  RETURN jsonb_build_object(
    'pedidoId', _pedido,
    'stocks', _stocks
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.crear_pedido(text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.crear_pedido(text, jsonb) TO authenticated;

-- ------------------------------------------------------------
-- 6. FUNCIÓN actualizar_pedido (edita cantidades y ajusta stock por diferencia)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.actualizar_pedido(uuid, jsonb);

CREATE OR REPLACE FUNCTION public.actualizar_pedido(
  _pedido_id uuid,
  _items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _item jsonb;
  _item_id uuid;
  _cant_nueva int;
  _cant_vieja int;
  _dif int;
  _prod_id uuid;
  _prod_nombre text;
  _prod_stock int;
  _total numeric;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pedidos WHERE id = _pedido_id) THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND rol = 'admin') THEN
    RAISE EXCEPTION 'Solo el admin puede editar pedidos';
  END IF;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _item_id := (_item->>'item_id')::uuid;
    _cant_nueva := (_item->>'cantidad')::int;

    IF _cant_nueva IS NULL OR _cant_nueva < 0 THEN
      RAISE EXCEPTION 'Cantidad inválida';
    END IF;

    SELECT cantidad, producto_id INTO _cant_vieja, _prod_id
    FROM pedido_items
    WHERE id = _item_id AND pedido_id = _pedido_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Item no encontrado en el pedido';
    END IF;

    _dif := _cant_nueva - _cant_vieja;

    IF _dif > 0 AND _prod_id IS NOT NULL THEN
      SELECT nombre, stock INTO _prod_nombre, _prod_stock
      FROM productos WHERE id = _prod_id FOR UPDATE;

      IF _prod_stock < _dif THEN
        RAISE EXCEPTION 'No hay stock suficiente de "%": quedan %', _prod_nombre, _prod_stock;
      END IF;

      UPDATE productos SET stock = stock - _dif, updated_at = now()
      WHERE id = _prod_id;
    END IF;

    IF _dif < 0 AND _prod_id IS NOT NULL THEN
      UPDATE productos SET stock = stock + ABS(_dif), updated_at = now()
      WHERE id = _prod_id;
    END IF;

    IF _cant_nueva = 0 THEN
      DELETE FROM pedido_items WHERE id = _item_id;
    ELSE
      UPDATE pedido_items SET cantidad = _cant_nueva WHERE id = _item_id;
    END IF;
  END LOOP;

  SELECT COALESCE(SUM(cantidad * precio), 0) INTO _total
  FROM pedido_items WHERE pedido_id = _pedido_id;

  UPDATE pedidos SET total = _total WHERE id = _pedido_id;

  RETURN jsonb_build_object('ok', true, 'total', _total);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.actualizar_pedido(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.actualizar_pedido(uuid, jsonb) TO authenticated;

-- ------------------------------------------------------------
-- 7. FUNCIÓN cancelar_pedido (devuelve stock y borra el pedido)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS public.cancelar_pedido(uuid);

CREATE OR REPLACE FUNCTION public.cancelar_pedido(_pedido_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _item record;
  _devueltos int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pedidos WHERE id = _pedido_id) THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND rol = 'admin') THEN
    RAISE EXCEPTION 'Solo el admin puede cancelar pedidos';
  END IF;

  FOR _item IN
    SELECT producto_id, cantidad FROM pedido_items WHERE pedido_id = _pedido_id
  LOOP
    IF _item.producto_id IS NOT NULL THEN
      UPDATE productos SET stock = stock + _item.cantidad, updated_at = now()
      WHERE id = _item.producto_id;
      _devueltos := _devueltos + 1;
    END IF;
  END LOOP;

  DELETE FROM pedidos WHERE id = _pedido_id;

  RETURN jsonb_build_object('ok', true, 'productosDevueltos', _devueltos);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cancelar_pedido(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancelar_pedido(uuid) TO authenticated;

-- ------------------------------------------------------------
-- 8. VENDEDORAS AUTORIZADAS (para hook Before User Created)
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
GRANT ALL ON public.vendedoras_autorizadas TO service_role;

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
-- 9. STORAGE (bucket productos)
-- ------------------------------------------------------------
-- Crear el bucket si no existe (idempotente)
INSERT INTO storage.buckets (id, name, public)
VALUES ('productos', 'productos', true)
ON CONFLICT (id) DO NOTHING;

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
-- 10. LIMPIEZA: tabla vendedoras obsoleta (migrada a profiles)
-- ------------------------------------------------------------
DROP TABLE IF EXISTS public.vendedoras CASCADE;

-- ------------------------------------------------------------
-- 11. ENTREGAS_VENDEDORA (0008_entregas_vendedora.sql)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entregas_vendedora (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendedora TEXT NOT NULL,
  vendedora_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  pedido_id UUID REFERENCES public.pedidos(id) ON DELETE SET NULL,
  fecha_entrega DATE NOT NULL DEFAULT CURRENT_DATE,
  metodo TEXT NOT NULL CHECK (metodo IN ('transferencia', 'efectivo')),
  monto NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  nota TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_entregas_vendedora_vendedora
  ON public.entregas_vendedora(vendedora);

CREATE INDEX IF NOT EXISTS idx_entregas_vendedora_fecha
  ON public.entregas_vendedora(fecha_entrega);

ALTER TABLE public.entregas_vendedora ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entregas_select_admin" ON public.entregas_vendedora;
CREATE POLICY "entregas_select_admin"
  ON public.entregas_vendedora
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

DROP POLICY IF EXISTS "entregas_select_vendedora" ON public.entregas_vendedora;
CREATE POLICY "entregas_select_vendedora"
  ON public.entregas_vendedora
  FOR SELECT
  TO authenticated
  USING (
    vendedora_id = auth.uid()
    OR vendedora = (
      SELECT nombre FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "entregas_write_admin" ON public.entregas_vendedora;
CREATE POLICY "entregas_write_admin"
  ON public.entregas_vendedora
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND rol = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND rol = 'admin'
    )
  );

-- GRANT necesario para que el insert no falle con "permission denied"
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.entregas_vendedora TO authenticated;
GRANT ALL ON TABLE public.entregas_vendedora TO service_role;

-- ------------------------------------------------------------
-- 12. NOTAS
-- ------------------------------------------------------------
-- - El bucket "productos" se crea en el paso 9 (INSERT INTO storage.buckets).
-- - El hook "Before User Created" debe registrarse manualmente en:
--     Dashboard → Authentication → Hooks → Before User Created → public.hook_restringir_signup
-- - La columna profiles.telefono se agrega en el paso 1.
-- - La tabla vendedoras (vieja) se elimina en el paso 10 con CASCADE.