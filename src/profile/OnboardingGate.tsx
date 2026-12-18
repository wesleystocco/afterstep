import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { db } from '../db/local';
import { supabase } from '../lib/supabase';
import { syncOnce } from '../sync/engine';
import { createSupabaseRemote } from '../sync/remote';
import { nextOnboardingStep } from './profile';

/** Sends new accounts through consent and goal before the main app. */
export function OnboardingGate() {
  const location = useLocation();
  const profile = useLiveQuery(async () => (await db.profile.toArray())[0] ?? null, []);
  const [checked, setChecked] = useState(false);
  const [offlineFirstRun, setOfflineFirstRun] = useState(false);

  useEffect(() => {
    void (async () => {
      if ((await db.profile.count()) === 0) {
        if (navigator.onLine) await syncOnce(createSupabaseRemote(supabase));
        else setOfflineFirstRun(true);
      }
      setChecked(true);
    })();
  }, []);

  if (profile === undefined || !checked) return <p className="form-note" style={{ padding: 24 }}>Carregando…</p>;
  if (offlineFirstRun && !profile) {
    return <p className="form-note" style={{ padding: 24 }}>Sem internet: conecte-se uma vez para o primeiro acesso.</p>;
  }
  const step = nextOnboardingStep(profile ?? undefined);
  if (step === 'consent') return <Navigate to="/consentimento" replace />;
  if (step === 'goal') return <Navigate to="/bem-vindo" replace />;
  // Quem tinha conta antes de "Sobre você" responde uma vez e volta para onde estava.
  if (step === 'about') return <Navigate to="/sobre-voce" replace state={{ from: location.pathname, mode: 'update' }} />;
  return <Outlet />;
}
