-- Tipo de item no orçamento (para bases que já rodaram a migration 06 sem a coluna)

ALTER TABLE quote_items
  ADD COLUMN IF NOT EXISTS item_type TEXT NOT NULL DEFAULT 'produto';

DO $$ BEGIN
  ALTER TABLE quote_items
    ADD CONSTRAINT quote_items_item_type_check
    CHECK (item_type IN ('produto', 'mao_de_obra'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

COMMENT ON COLUMN quote_items.item_type IS 'produto = material/estoque; mao_de_obra = serviço/labor';
