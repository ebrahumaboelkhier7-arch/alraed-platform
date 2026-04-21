import React from 'react';
import { MainLayout } from './MainLayout';

export const AdminLayout = ({ children }: { children: React.ReactNode }) => (
  <MainLayout>
    {children}
  </MainLayout>
);
