// Super Admin area: /app/super-admin/* (role 'super_admin').
// Overview: Hassan (pages/admin/AdminDashboard.jsx). Feature pages: Anas (pages/platform/*).
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminDashboard from '../admin/AdminDashboard.jsx';
import PlatformCompanies from '../platform/Companies.jsx';
import PlatformCompanyDetails from '../platform/CompanyDetails.jsx';
import PlatformPlans from '../platform/Plans.jsx';
import PlatformUsers from '../platform/PlatformUsers.jsx';
import PlatformPayments from '../platform/Payments.jsx';
import PlatformSettings from '../platform/PlatformSettings.jsx';
import PlatformQuality from '../platform/QualityOverview.jsx'; // AI Quality Supervisor (Hassan)

export default function SuperAdminDashboard() {
  return (
    <Routes>
      <Route index element={<AdminDashboard />} />
      <Route path="companies" element={<PlatformCompanies />} />
      <Route path="companies/:id" element={<PlatformCompanyDetails />} />
      <Route path="plans" element={<PlatformPlans />} />
      <Route path="users" element={<PlatformUsers />} />
      <Route path="payments" element={<PlatformPayments />} />
      <Route path="quality" element={<PlatformQuality />} />
      <Route path="settings" element={<PlatformSettings />} />
      <Route path="*" element={<Navigate to="/app/super-admin" replace />} />
    </Routes>
  );
}
