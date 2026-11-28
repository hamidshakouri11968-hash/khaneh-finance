import {createClient} from '@supabase/supabase-js';
const url=(import.meta.env.VITE_SUPABASE_URL||'').trim(), key=(import.meta.env.VITE_SUPABASE_ANON_KEY||'').trim();
export const configError=!url||!key?'تنظیمات عمومی Supabase در فایل .env کامل نیست.':'';
export const supabase=configError?null:createClient(url,key);
async function result(query){const {data,error}=await query;if(error)throw error;return data;}
export const memberships=id=>result(supabase.from('ledger_members').select('ledger_id,role,ledgers(name)').eq('user_id',id).order('created_at'));
export const accounts=id=>result(supabase.from('house_accounts').select('id,name').eq('ledger_id',id).order('name'));
export const addAccount=(ledger_id,name)=>result(supabase.from('house_accounts').insert({ledger_id,name}));
export const revise=args=>result(supabase.rpc('kh_revise',args));
export async function history(book,id){const rows=[];for(let i=0;;){const page=await result(supabase.from('expense_changes').select('action,actor,actor_email,changed_at,reason,prior,revised,revision').eq('ledger_id',book).eq('expense_id',id).order('revision').range(i,i+99));if(!page.length)return rows;rows.push(...page);i+=page.length;}}
export async function expenses(id){const rows=[];for(let i=0;;){const page=await result(supabase.from('expenses').select('id,revision,voided_at,source_account_id,amount_rials::text,payer_name,financial_date,created_at,description,recorded_by,recorder_email').eq('ledger_id',id).order('financial_date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(i,i+199));if(!page.length)return rows;rows.push(...page);i+=page.length;}}
export async function send(d){const {error}=await supabase.from('expenses').insert(d);if(!error)return;if(error.code==='23505'){const found=await result(supabase.from('expenses').select('client_id').eq('ledger_id',d.ledger_id).eq('client_id',d.client_id).maybeSingle());if(found)return;}throw error;}
