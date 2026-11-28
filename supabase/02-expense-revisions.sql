-- Incremental migration on top of 01-house-accounts.sql. Run as project owner.
BEGIN;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS voided_at timestamptz;
CREATE TABLE IF NOT EXISTS public.expense_changes (
 expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE RESTRICT,
 ledger_id uuid NOT NULL REFERENCES public.ledgers(id), revision integer NOT NULL,
 action text NOT NULL CHECK(action IN ('edit','void')), actor uuid NOT NULL, actor_email text,
 changed_at timestamptz NOT NULL DEFAULT now(), reason text NOT NULL,
 prior jsonb NOT NULL, revised jsonb NOT NULL, PRIMARY KEY(expense_id,revision));
ALTER TABLE public.expense_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.expense_changes FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.expense_changes TO authenticated;
DROP POLICY IF EXISTS kh_change_read ON public.expense_changes;
CREATE POLICY kh_change_read ON public.expense_changes FOR SELECT TO authenticated USING (khaneh_private.in_book(ledger_id));
-- No direct UPDATE/DELETE grant. Only this narrowly scoped function writes revisions.
CREATE OR REPLACE FUNCTION public.kh_revise(p_book uuid,p_id uuid,p_revision integer,p_action text,p_reason text,p_account uuid DEFAULT NULL,p_amount bigint DEFAULT NULL,p_day date DEFAULT NULL,p_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid := auth.uid(); oldrow public.expenses%ROWTYPE; newrow public.expenses%ROWTYPE; account_name text;
BEGIN
 IF u IS NULL OR NOT khaneh_private.in_book(p_book) THEN RAISE EXCEPTION 'دسترسی به دفتر ندارید'; END IF;
 SELECT * INTO oldrow FROM public.expenses WHERE ledger_id=p_book AND id=p_id FOR UPDATE;
 IF NOT FOUND OR (oldrow.recorded_by IS DISTINCT FROM u AND NOT khaneh_private.in_book(p_book,true)) THEN RAISE EXCEPTION 'اجازه تغییر این سند را ندارید'; END IF;
 IF oldrow.voided_at IS NOT NULL OR p_revision IS DISTINCT FROM oldrow.revision THEN RAISE EXCEPTION 'سند تغییر کرده است؛ دفتر را تازه‌سازی کنید'; END IF;
 IF coalesce(length(trim(p_reason)),0) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'دلیل تغییر الزامی است (تا ۲۴۰ حرف)'; END IF;
 IF p_action='edit' THEN
  IF p_amount IS NULL OR p_amount<=0 OR p_day IS NULL OR length(coalesce(p_note,''))>160 THEN RAISE EXCEPTION 'اطلاعات اصلاح سند معتبر نیست'; END IF;
  SELECT name INTO STRICT account_name FROM public.house_accounts WHERE ledger_id=p_book AND id=p_account;
  UPDATE public.expenses SET amount_rials=p_amount, financial_date=p_day, source_account_id=p_account,payer_name=account_name,description=coalesce(p_note,''),revision=revision+1 WHERE id=p_id RETURNING * INTO newrow;
 ELSIF p_action='void' THEN
  UPDATE public.expenses SET voided_at=now(),revision=revision+1 WHERE id=p_id RETURNING * INTO newrow;
 ELSE RAISE EXCEPTION 'عملیات ناشناخته'; END IF;
 INSERT INTO public.expense_changes(expense_id,ledger_id,revision,action,actor,actor_email,reason,prior,revised)
 VALUES(p_id,p_book,newrow.revision,p_action,u,auth.jwt()->>'email',trim(p_reason),to_jsonb(oldrow)||jsonb_build_object('amount_rials',oldrow.amount_rials::text),to_jsonb(newrow)||jsonb_build_object('amount_rials',newrow.amount_rials::text));
END $$;
REVOKE ALL ON FUNCTION public.kh_revise(uuid,uuid,integer,text,text,uuid,bigint,date,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kh_revise(uuid,uuid,integer,text,text,uuid,bigint,date,text) TO authenticated;
COMMIT;
