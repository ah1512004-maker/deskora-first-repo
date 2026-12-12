// Customer area: /app/customer/* (role 'customer').
// Dashboard: Hassan (pages/customer/CustomerDashboard.jsx). Ticket pages: Anas (pages/customer/*).
import { Routes, Route, Navigate } from 'react-router-dom';
import CustomerOverview from '../customer/CustomerDashboard.jsx';
import CustomerMyTickets from '../customer/CustomerTickets.jsx';
import CustomerCreateTicket from '../customer/CreateTicket.jsx';
import CustomerTicket from '../customer/CustomerTicket.jsx';

export default function CustomerDashboard() {
  return (
    <Routes>
      <Route index element={<CustomerOverview />} />
      <Route path="tickets" element={<CustomerMyTickets />} />
      <Route path="tickets/new" element={<CustomerCreateTicket />} />
      <Route path="tickets/:id" element={<CustomerTicket />} />
      <Route path="*" element={<Navigate to="/app/customer" replace />} />
    </Routes>
  );
}
