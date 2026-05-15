
ALTER TYPE public.payment_status ADD VALUE IF NOT EXISTS 'partial';
ALTER TABLE public.fees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, authenticated, anon;

DROP TRIGGER IF EXISTS trg_fees_updated_at ON public.fees;
CREATE TRIGGER trg_fees_updated_at BEFORE UPDATE ON public.fees
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
