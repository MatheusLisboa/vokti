-- Ciclo de plano: 30 dias até renovação confirmada pelo superadmin

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS plan_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;

-- Amplia status com "expirado"
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_status_check;

ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_status_check
  CHECK (status IN ('ativo', 'suspenso', 'trial', 'expirado'));

-- Backfill: ciclo de 30 dias a partir da criação
UPDATE public.organizations
SET
  plan_started_at = COALESCE(plan_started_at, created_at, now()),
  plan_expires_at = COALESCE(
    plan_expires_at,
    COALESCE(created_at, now()) + interval '30 days'
  )
WHERE plan_started_at IS NULL OR plan_expires_at IS NULL;

-- Já vencidos → expirado (exceto suspensos manuais)
UPDATE public.organizations
SET status = 'expirado'
WHERE plan_expires_at < now()
  AND status IN ('ativo', 'trial');

COMMENT ON COLUMN public.organizations.plan_started_at IS 'Início do ciclo atual do plano';
COMMENT ON COLUMN public.organizations.plan_expires_at IS 'Fim do ciclo (30 dias); após isso fica expirado até renovação do superadmin';
