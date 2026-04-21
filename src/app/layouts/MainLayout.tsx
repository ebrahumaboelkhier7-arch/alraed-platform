import React from 'react';

export const MainLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-slate-950 text-slate-100">
    {children}
  </div>
);
