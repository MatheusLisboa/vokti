-- Seed data for HashTAG (run after creating a demo auth user manually)
-- Replace DEMO_USER_ID with the auth.users UUID after signup

-- Demo organization
INSERT INTO organizations (id, name, slug, document, phone, email)
VALUES (
  'a0000000-0000-4000-8000-000000000001',
  'HashTAG Segurança Eletrônica',
  'hashtag-demo',
  '12.345.678/0001-90',
  '(11) 3000-0000',
  'contato@hashtag.seg.br'
)
ON CONFLICT (slug) DO NOTHING;

-- Note: profiles require auth.users entry.
-- After creating user via Supabase Auth with email admin@hashtag.seg.br:
--
-- INSERT INTO profiles (id, organization_id, email, full_name, role)
-- VALUES (
--   '<auth-user-uuid>',
--   'a0000000-0000-4000-8000-000000000001',
--   'admin@hashtag.seg.br',
--   'Administrador Demo',
--   'administrador'
-- );

INSERT INTO clients (
  id, organization_id, name, document, email, phone,
  address_street, address_number, address_neighborhood,
  address_city, address_state, address_zip, status
) VALUES
(
  'b0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'Condomínio Residencial Aurora',
  '12.345.678/0001-90',
  'sindico@aurora.com.br',
  '(11) 3456-7890',
  'Av. Paulista', '1000', 'Bela Vista',
  'São Paulo', 'SP', '01310-100', 'ativo'
),
(
  'b0000000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'Indústria Metalúrgica Silva Ltda',
  '98.765.432/0001-10',
  'seguranca@metalurgicasilva.com.br',
  '(11) 4567-8901',
  'Rua Industrial', '450', 'Jardim Industrial',
  'Guarulhos', 'SP', '07000-000', 'ativo'
)
ON CONFLICT DO NOTHING;

INSERT INTO products (
  id, organization_id, sku, name, category, unit,
  quantity, min_quantity, unit_cost, unit_price, location
) VALUES
(
  'c0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  'CAM-4MP-001',
  'Câmera Dome IP 4MP',
  'cftv',
  'un',
  24, 10, 280, 450, 'Prateleira A1'
),
(
  'c0000000-0000-4000-8000-000000000002',
  'a0000000-0000-4000-8000-000000000001',
  'FON-12V-5A',
  'Fonte 12V 5A',
  'consumivel',
  'un',
  3, 15, 35, 65, 'Gaveta C3'
)
ON CONFLICT DO NOTHING;
