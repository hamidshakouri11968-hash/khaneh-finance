-- Phase Zero upgrade 01. Use SQL Editor as project owner, on the existing database.
BEGIN;
CREATE SCHEMA IF NOT EXISTS khaneh_private;
REVOKE ALL ON SCHEMA khaneh_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA khaneh_private TO authenticated;
CREATE OR REPLACE FUNCTION khaneh_private.in_book(book uuid, owners_only boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS(SELECT 1 FROM public.ledger_members m WHERE m.ledger_id=book AND m.user_id=(SELECT auth.uid()) AND (NOT owners_only OR m.role='owner'))
$$;
REVOKE ALL ON FUNCTION khaneh_private.in_book(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION khaneh_private.in_book(uuid,boolean) TO authenticated;
ALTER TABLE public.ledger_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "members can view membership of their ledgers" ON public.ledger_members;
CREATE POLICY "members can view membership of their ledgers" ON public.ledger_members FOR SELECT TO authenticated USING (khaneh_private.in_book(ledger_id));
CREATE TABLE IF NOT EXISTS public.house_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ledger_id uuid NOT NULL REFERENCES public.ledgers(id), name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80 AND name=trim(name)), UNIQUE(ledger_id,name), UNIQUE(ledger_id,id));
ALTER TABLE public.house_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS kh_accounts_read ON public.house_accounts;
CREATE POLICY kh_accounts_read ON public.house_accounts FOR SELECT TO authenticated USING(khaneh_private.in_book(ledger_id));
DROP POLICY IF EXISTS kh_accounts_add ON public.house_accounts;
CREATE POLICY kh_accounts_add ON public.house_accounts FOR INSERT TO authenticated WITH CHECK(khaneh_private.in_book(ledger_id,true));
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS source_account_id uuid, ADD COLUMN IF NOT EXISTS recorder_email text;
DO $$ BEGIN IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='public.expenses'::regclass AND conname='kh_expense_account_fk') THEN
 ALTER TABLE public.expenses ADD CONSTRAINT kh_expense_account_fk FOREIGN KEY(ledger_id,source_account_id) REFERENCES public.house_accounts(ledger_id,id); END IF; END $$;
CREATE OR REPLACE FUNCTION khaneh_private.stamp_expense() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NEW.ledger_id IS NULL OR NOT khaneh_private.in_book(NEW.ledger_id) THEN RAISE EXCEPTION 'Ledger access denied'; END IF;
 SELECT a.name INTO STRICT NEW.payer_name FROM public.house_accounts a WHERE a.id=NEW.source_account_id AND a.ledger_id=NEW.ledger_id;
 NEW.recorded_by := auth.uid(); NEW.recorder_email := auth.jwt()->>'email'; NEW.created_at := now(); RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS kh_stamp_expense ON public.expenses;
CREATE TRIGGER kh_stamp_expense BEFORE INSERT ON public.expenses FOR EACH ROW EXECUTE FUNCTION khaneh_private.stamp_expense();
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledgers ENABLE ROW LEVEL SECURITY;
-- Phase Zero client is append-only. No browser writes to membership, previous entries or schema.
REVOKE ALL ON public.house_accounts,public.ledger_members,public.ledgers,public.expenses FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.house_accounts,public.ledger_members,public.ledgers,public.expenses TO authenticated;
GRANT INSERT(ledger_id,name) ON public.house_accounts TO authenticated;
GRANT INSERT(client_id,ledger_id,source_account_id,financial_date,description,amount_rials) ON public.expenses TO authenticated;
COMMIT;
