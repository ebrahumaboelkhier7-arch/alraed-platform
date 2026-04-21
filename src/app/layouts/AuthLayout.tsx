import React from 'react';

export const AuthLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 px-4 py-8">
    {children}
  </div>
);
