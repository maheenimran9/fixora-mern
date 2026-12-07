import React from 'react';
import { LogOut } from 'lucide-react';
import { Btn } from '../../ui/primitives';
import '../../ui/ui.css';

/** Shared page frame for the provider pending / status screens. */
export function PartnerFrame({ subtitle, onHome, onLogout, actions, children }) {
  return (
    <div className="ui-root flex min-h-screen flex-col">
      <header className="bg-deep text-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <button type="button" onClick={onHome} className="flex items-center gap-3 text-left">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-sun font-display font-bold text-deep">S</span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-semibold">Sahulat</span>
              <span className="block text-xs text-[#8fb1ab]">{subtitle}</span>
            </span>
          </button>
          <div className="flex items-center gap-2">
            {actions}
            <button type="button" id="btn-portal-logout" onClick={onLogout} className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-deep-3 px-3.5 text-sm font-semibold text-white hover:bg-deep-2">
              <LogOut size={15} /> Log out
            </button>
          </div>
        </div>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-5">{children}</div>
      </main>
    </div>
  );
}

export { Btn };
