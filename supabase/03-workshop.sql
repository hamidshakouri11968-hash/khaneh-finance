-- Preview only. Requires existing phase 0. No existing ledger is enabled automatically.
begin;
create table public.kh_workshops(ledger_id uuid primary key references public.ledgers(id));
create table public.kh_jobs(id uuid primary key, ledger_id uuid not null references public.kh_workshops, title text not null check(length(trim(title)) between 1 and 100), customer text not null check(length(trim(customer)) between 1 and 100), billed bigint not null check(billed between 1 and 999999999999999), received bigint not null default 0 check(received between 0 and billed), due date not null, actor uuid not null references auth.users, created_at timestamptz not null default now(), unique(ledger_id,id));
create table public.kh_receipts(id uuid primary key, ledger_id uuid not null, job uuid not null, account uuid not null, amount bigint not null check(amount>0), financial_day date not null, actor uuid not null references auth.users, created_at timestamptz not null default now(), foreign key(ledger_id,job) references public.kh_jobs(ledger_id,id), foreign key(ledger_id,account) references public.house_accounts(ledger_id,id));
create index on public.kh_receipts(ledger_id,job,created_at);
alter table public.kh_workshops enable row level security;
alter table public.kh_jobs enable row level security;
alter table public.kh_receipts enable row level security;
revoke all on public.kh_workshops, public.kh_jobs, public.kh_receipts from public,anon,authenticated;
grant select on public.kh_workshops, public.kh_jobs, public.kh_receipts to authenticated;
create policy wk_read on public.kh_workshops for select to authenticated using(khaneh_private.in_book(ledger_id));
create policy job_read on public.kh_jobs for select to authenticated using(khaneh_private.in_book(ledger_id));
create policy receipt_read on public.kh_receipts for select to authenticated using(khaneh_private.in_book(ledger_id));
create function public.kh_issue(p_book uuid,p_id uuid,p_title text,p_customer text,p_rials bigint,p_due date) returns void language plpgsql security definer set search_path='' as $$
begin
 if not khaneh_private.in_book(p_book,true) then raise exception 'صدور فقط برای مالک کارگاه مجاز است'; end if;
 insert into public.kh_jobs(id,ledger_id,title,customer,billed,due,actor) values(p_id,p_book,p_title,p_customer,p_rials,p_due,auth.uid()) on conflict(id) do nothing;
 if not exists(select from public.kh_jobs where id=p_id and ledger_id=p_book and actor=auth.uid() and billed=p_rials and title=p_title and customer=p_customer and due=p_due) then raise exception 'شناسه با سند مطابقت ندارد'; end if;
end $$;
create function public.kh_collect(p_book uuid,p_id uuid,p_job uuid,p_account uuid,p_rials bigint,p_day date) returns void language plpgsql security definer set search_path='' as $$
declare j public.kh_jobs; prior public.kh_receipts;
begin
 if not khaneh_private.in_book(p_book) then raise exception 'دسترسی به دفتر مجاز نیست'; end if;
 select * into strict j from public.kh_jobs where id=p_job and ledger_id=p_book for update;
 select * into prior from public.kh_receipts where id=p_id;
 if found then
 if prior.ledger_id=p_book and prior.job=p_job and prior.actor=auth.uid() and prior.account=p_account and prior.amount=p_rials and prior.financial_day=p_day then return;end if;
 raise exception 'شناسه با دریافت مطابقت ندارد';end if;
 if p_rials is null or p_rials<=0 or p_rials>j.billed-j.received then raise exception 'مبلغ باید مثبت و حداکثر برابر مانده باشد';end if;
 insert into public.kh_receipts values(p_id,p_book,p_job,p_account,p_rials,p_day,auth.uid(),now());
 update public.kh_jobs set received=received+p_rials where id=p_job;
end $$;
revoke all on function public.kh_issue(uuid,uuid,text,text,bigint,date), public.kh_collect(uuid,uuid,uuid,uuid,bigint,date) from public,anon,authenticated;
grant execute on function public.kh_issue(uuid,uuid,text,text,bigint,date), public.kh_collect(uuid,uuid,uuid,uuid,bigint,date) to authenticated;
commit;
