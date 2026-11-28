import { createLocalBackend } from './localBackend';
import { supabaseBackend } from './supabaseBackend';
import { supabaseEnabled } from './supabaseClient';
import type { Backend } from './types';

/** 환경변수가 있으면 Supabase, 없으면 localStorage 데모 모드로 동작한다. */
export const db: Backend = supabaseEnabled ? supabaseBackend : createLocalBackend();

export const dataMode: 'demo' | 'supabase' = supabaseEnabled ? 'supabase' : 'demo';

export const modeLabel = dataMode === 'demo' ? '데모 모드' : 'Supabase 연결됨';
