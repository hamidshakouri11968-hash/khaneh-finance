import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configError = !url || !key || url.includes('YOUR-PROJECT') || key.includes('YOUR_');
export const supabase = configError ? null : createClient(url, key, { auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true } });
const DRAFTS_KEY = 'khaneh-phase-zero-drafts-v1';
export function readDrafts() { try { return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]'); } catch { return []; } }
function writeDrafts(items) { localStorage.setItem(DRAFTS_KEY, JSON.stringify(items)); }
export async function submitExpense(draft) {
  const { error } = await supabase.from('expenses').upsert({
    client_id:draft.id, ledger_id:draft.ledger_id, amount_rials:draft.amount_rials,
    description:draft.description, payer_name:draft.payer_name, financial_date:draft.financial_date, recorded_by:draft.recorded_by
  }, { onConflict:'client_id', ignoreDuplicates:true });
  if (error) throw error;
  writeDrafts(readDrafts().filter(item => item.id !== draft.id));
}
export async function fetchExpenses(ledgerId) {
  const {data,error}=await supabase.from('expenses').select('id,amount_rials,description,payer_name,financial_date,created_at,client_id').eq('ledger_id',ledgerId).order('created_at',{ascending:false});
  if(error) throw error; return data || [];
}
export async function saveAndSend(draft) {
  const drafts=readDrafts();
  if(!drafts.some(item=>item.id===draft.id)) writeDrafts([...drafts,draft]);
  await submitExpense(draft);
}
export async function retryDraft(draft) { await submitExpense(draft); }
export async function getMembership(userId) {
  const {data,error}=await supabase.from('ledger_members').select('ledger_id,role,ledgers(id,name)').eq('user_id',userId).limit(1).maybeSingle();
  if(error) throw error; return data;
}
