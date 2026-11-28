import { supabase } from './db.js';
export async function signIn(email,password) { const {data,error}=await supabase.auth.signInWithPassword({email,password}); if(error) throw error; return data.session; }
export async function signOut() { const {error}=await supabase.auth.signOut(); if(error) throw error; }
export async function currentSession() { const {data,error}=await supabase.auth.getSession(); if(error) throw error; return data.session; }
