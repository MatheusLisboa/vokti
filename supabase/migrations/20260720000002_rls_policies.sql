-- Row Level Security policies

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_order_checklist ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_order_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_order_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;

-- Organizations: members can read their org; only admin can update
CREATE POLICY "org_select" ON organizations FOR SELECT
  USING (id = public.current_organization_id());

CREATE POLICY "org_update" ON organizations FOR UPDATE
  USING (id = public.current_organization_id() AND public.current_user_role() = 'administrador');

-- Profiles
CREATE POLICY "profiles_select" ON profiles FOR SELECT
  USING (organization_id = public.current_organization_id());

CREATE POLICY "profiles_update_self" ON profiles FOR UPDATE
  USING (id = auth.uid() OR public.current_user_role() IN ('administrador', 'supervisor'));

CREATE POLICY "profiles_insert" ON profiles FOR INSERT
  WITH CHECK (
    organization_id = public.current_organization_id()
    AND public.current_user_role() = 'administrador'
  );

-- Generic org-scoped policies helper pattern
CREATE POLICY "clients_all" ON clients FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "client_timeline_all" ON client_timeline FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "client_files_all" ON client_files FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "equipments_all" ON equipments FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "technicians_all" ON technicians FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "service_orders_all" ON service_orders FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "os_checklist_all" ON service_order_checklist FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM service_orders so
      WHERE so.id = service_order_id
        AND so.organization_id = public.current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM service_orders so
      WHERE so.id = service_order_id
        AND so.organization_id = public.current_organization_id()
    )
  );

CREATE POLICY "os_materials_all" ON service_order_materials FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM service_orders so
      WHERE so.id = service_order_id
        AND so.organization_id = public.current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM service_orders so
      WHERE so.id = service_order_id
        AND so.organization_id = public.current_organization_id()
    )
  );

CREATE POLICY "os_photos_all" ON service_order_photos FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "contracts_all" ON contracts FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

-- Financial: only admin, supervisor, financeiro
CREATE POLICY "financial_select" ON financial_transactions FOR SELECT
  USING (
    organization_id = public.current_organization_id()
    AND public.current_user_role() IN ('administrador', 'supervisor', 'financeiro')
  );

CREATE POLICY "financial_write" ON financial_transactions FOR ALL
  USING (
    organization_id = public.current_organization_id()
    AND public.current_user_role() IN ('administrador', 'financeiro')
  )
  WITH CHECK (
    organization_id = public.current_organization_id()
    AND public.current_user_role() IN ('administrador', 'financeiro')
  );

CREATE POLICY "products_all" ON products FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "stock_movements_all" ON stock_movements FOR ALL
  USING (organization_id = public.current_organization_id())
  WITH CHECK (organization_id = public.current_organization_id());

CREATE POLICY "notifications_own" ON notifications FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "activities_select" ON activities FOR SELECT
  USING (organization_id = public.current_organization_id());

CREATE POLICY "activities_insert" ON activities FOR INSERT
  WITH CHECK (organization_id = public.current_organization_id());
