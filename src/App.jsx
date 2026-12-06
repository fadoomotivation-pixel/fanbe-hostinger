// src/App.jsx
import React, { useState, useEffect } from 'react';
import { BROKER_PORTAL_URL } from '@/lib/brokerPortalUrl';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from '@/components/ui/toaster';
import ScrollToTop from './components/ScrollToTop';
import Header from './components/Header';
import Footer from './components/Footer';
import SiteVisitModal from './components/SiteVisitModal';
import FloatingWhatsAppButton from './components/FloatingWhatsAppButton';
import SocialProofToast from './components/SocialProofToast';
import { WhatsAppLeadProvider } from './context/WhatsAppLeadContext';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import ProjectsListingPage from './pages/ProjectsListingPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import WhyInvestPage from './pages/WhyInvestPage';
import ContactPage from './pages/ContactPage';
import BrokerRegisterPage from './pages/BrokerRegisterPage';
import BrokerPayoutPortalPage from './pages/BrokerPayoutPortalPage';
import KunjBihariLanding from './pages/KunjBihariLanding';

// CRM Imports
import ProtectedRoute from './components/ProtectedRoute';
import BrokerProtectedRoute from './components/BrokerProtectedRoute';
import CRMLayout from './crm/components/CRMLayout';
import CRMLogin from './crm/pages/CRMLogin';
import ForgotPassword from './crm/pages/ForgotPassword';
import CRMAdminDashboard from './crm/pages/CRMAdminDashboard';
import SalesExecutiveDashboard from './crm/pages/SalesExecutiveDashboard';
import SalesExecutivePerformance from './crm/pages/SalesExecutivePerformance';
import DailyWorkLog from './crm/pages/DailyWorkLog';
import EmployeeManagement from './crm/pages/EmployeeManagement';
import LeadManagement from './crm/pages/LeadManagement';
import CustomerManagement from './crm/pages/CustomerManagement';
import InvoiceManagement from './crm/pages/InvoiceManagement';
import MasterSettings from './crm/pages/MasterSettings';
import CRMProfile from './crm/pages/CRMProfile';
import NotificationSettings from './crm/pages/NotificationSettings';
import WhatsAppTemplates from './crm/pages/WhatsAppTemplates';
import EmployeeWorkHistory from './crm/pages/EmployeeWorkHistory';
import AdminDailyReports from './crm/pages/AdminDailyReports';
import AdminPerformanceDashboard from './crm/pages/AdminPerformanceDashboard';
import ProjectManagement from './crm/pages/ProjectManagement';
import SubAdminDashboard from './crm/pages/SubAdminDashboard';
import SubAdminManagement from './crm/pages/SubAdminManagement';
import HRManagerManagement from './crm/pages/HRManagerManagement';
import StaffManagementSubAdmin from './crm/pages/StaffManagementSubAdmin';
import StaffPerformanceSubAdmin from './crm/pages/StaffPerformanceSubAdmin';
import RevenueAnalytics from './crm/pages/RevenueAnalytics';
import CallAnalytics from './crm/pages/CallAnalytics';
import BookingAnalytics from './crm/pages/BookingAnalytics';
import MyLeads from './crm/pages/MyLeads';
import LeadDetail from './crm/pages/LeadDetail';
import EditLead from './crm/pages/EditLead';
import CreateManualLead from './crm/pages/CreateManualLead';
import UpdateLeadStatus from './crm/pages/UpdateLeadStatus';
import DailyCalling from './crm/pages/DailyCalling';
import LeadSearch from './crm/pages/LeadSearch';
import SmartGuidance from './crm/pages/SmartGuidance';
import EmployeeIntelligence from './crm/pages/EmployeeIntelligence';
import SiteVisits from './crm/pages/SiteVisits';
import Bookings from './crm/pages/Bookings';
import Tasks from './crm/pages/Tasks';
import EODReports from './crm/pages/EODReports';
import SalesTools from './crm/pages/SalesTools';
import MobileEmployeeDashboard from './crm/pages/MobileEmployeeDashboard';
import EmployeeCRMHome from './crm/pages/EmployeeCRMHome';
import MobileLeadList from './crm/pages/MobileLeadList';
import MobileLeadDetails from './crm/pages/MobileLeadDetails';
import MobileBottomNav from './crm/components/MobileBottomNav';
import { useMobile } from '@/lib/useMobile';
import { useAuth } from '@/context/AuthContext';
import ContentManagementDashboard from './crm/pages/ContentManagementDashboard';
import HomepageSettings from './crm/pages/HomepageSettings';
import ProjectPagesEditor from './crm/pages/ProjectPagesEditor';
import NavigationMenuEditor from './crm/pages/NavigationMenuEditor';
import CRMSettings from './crm/pages/CRMSettings';
import PromotionMaterialsManager from './crm/pages/PromotionMaterialsManager';
import PromotionMaterialsViewer from './crm/pages/PromotionMaterialsViewer';
import HomepageContentEditor from './crm/pages/HomepageContentEditor';
import DeveloperConsole from './crm/pages/DeveloperConsole';
import ProjectDocumentsPage from './pages/crm/admin/cms/ProjectDocumentsPage';
import SuperAdminSettings from './crm/pages/SuperAdminSettings';
import SecuritySettings from './crm/pages/SecuritySettings';
import ImportWorkLogs from './crm/pages/ImportWorkLogs';
import ImportLeads from './crm/pages/ImportLeads';
import ClearCacheUtility from './crm/pages/ClearCacheUtility';
import LeadsAssignmentDebug from './crm/pages/LeadsAssignmentDebug';
import EmployeeAddLead from './crm/pages/EmployeeAddLead';
import EmployeeSubmittedLeads from './crm/pages/EmployeeSubmittedLeads';
import AdminEmployeeLeads from './crm/pages/AdminEmployeeLeads';
import ReassignLeads from './crm/pages/ReassignLeads';

// ✅ HR Module
import HREmployeeMaster from './crm/pages/hr/HREmployeeMaster';
import HRDashboard     from './crm/pages/hr/HRDashboard';
import HRAttendance   from './crm/pages/hr/HRAttendance';
import HRPayroll      from './crm/pages/hr/HRPayroll';
import HRDocuments    from './crm/pages/hr/HRDocuments';

// ✅ Attendance Module
import Attendance      from './crm/pages/Attendance';
import AttendanceAdmin from './crm/pages/AttendanceAdmin';

const EMPLOYEE_ROLES = ['sales_executive', 'telecaller', 'manager'];

const SmartDashboard = () => {
  const { user } = useAuth();
  if (user?.role === 'sub_admin') return <SubAdminDashboard />;
  return <CRMAdminDashboard />;
};

// ✅ Smart employee landing: always go to Call CRM
const EmployeeLanding = () => {
  return <Navigate to="/crm/sales/crm" replace />;
};

// Hands a broker straight to the portal that can actually sign them in.
// A full-page redirect, not <Navigate>: the portal is a different app on a
// different host, so React Router cannot route to it.
const BrokerPortalRedirect = () => {
  useEffect(() => { window.location.replace(BROKER_PORTAL_URL); }, []);
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F3A5F] px-6 text-center">
      <p className="text-white/80 text-sm">
        Broker portal खुल रहा है…{' '}
        <a href={BROKER_PORTAL_URL} className="underline font-semibold text-[#D4AF37]">
          यहाँ टैप करें
        </a>
      </p>
    </div>
  );
};

const AppRoutes = ({ onBookSiteVisit }) => {
  const location  = useLocation();
  const navigate  = useNavigate();
  const isMobile  = useMobile();
  const { user }  = useAuth();
  const isCRM     = location.pathname.startsWith('/crm') || location.pathname === '/forgot-password';
  const isLanding = location.pathname === '/kunj-bihari';
  const isEmployeeRole = EMPLOYEE_ROLES.includes(user?.role);

  // When the Capacitor-wrapped APK boots, Capacitor serves the bundled
  // dist/index.html at path "/" — which would render the marketing
  // HomePage inside the CRM app. Detect native platforms and bounce to
  // /crm/login on first mount. Web users continue to see the marketing
  // site at fanbegroup.com/ as before.
  useEffect(() => {
    if (Capacitor.isNativePlatform() && location.pathname === '/') {
      navigate('/crm/login', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLanding) {
    return <KunjBihariLanding />;
  }

  if (isCRM) {
    return (
      <>
        <Routes>
          <Route path="/crm/login" element={<CRMLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/crm/*" element={
            <ProtectedRoute>
              {location.pathname === '/crm/developer-console' ? <DeveloperConsole /> : (
                <CRMLayout>
                  <Routes>
                    {/* ✅ Employee redirects — all lead to Call CRM */}
                    <Route path="dashboard"        element={<Navigate to="/crm/admin/dashboard" replace />} />
                    <Route path="leads"            element={<Navigate to="/crm/admin/leads" replace />} />
                    <Route path="staff"            element={<Navigate to="/crm/admin/staff-management" replace />} />
                    <Route path="reports"          element={<Navigate to="/crm/admin/staff-performance" replace />} />
                    <Route path="employee-dashboard" element={<Navigate to="/crm/sales/crm" replace />} />
                    <Route path="my-leads"         element={<Navigate to="/crm/sales/my-leads" replace />} />

                    {/* Debug */}
                    <Route path="debug/lead-assignments" element={<LeadsAssignmentDebug />} />

                    {/* ── Admin / Sub-Admin ── */}
                    <Route path="admin/dashboard"           element={<ProtectedRoute allowedRoles={['super_admin','sub_admin']}><SmartDashboard /></ProtectedRoute>} />
                    <Route path="admin/employees"           element={<ProtectedRoute allowedRoles={['super_admin']}><EmployeeManagement /></ProtectedRoute>} />
                    <Route path="admin/employee-management" element={<ProtectedRoute allowedRoles={['super_admin']}><EmployeeManagement /></ProtectedRoute>} />
                    <Route path="admin/sub-admins"          element={<ProtectedRoute allowedRoles={['super_admin']}><SubAdminManagement /></ProtectedRoute>} />
                    <Route path="admin/hr-managers"         element={<ProtectedRoute allowedRoles={['super_admin']}><HRManagerManagement /></ProtectedRoute>} />
                    <Route path="admin/leads"               element={<LeadManagement />} />
                    <Route path="admin/customers"           element={<CustomerManagement />} />
                    <Route path="admin/invoices"            element={<InvoiceManagement />} />
                    <Route path="admin/settings"            element={<ProtectedRoute allowedRoles={['super_admin']}><MasterSettings /></ProtectedRoute>} />
                    <Route path="admin/crm-settings"        element={<ProtectedRoute allowedRoles={['super_admin']}><CRMSettings /></ProtectedRoute>} />
                    <Route path="admin/settings/account"    element={<ProtectedRoute allowedRoles={['super_admin']}><SuperAdminSettings /></ProtectedRoute>} />
                    <Route path="admin/settings/staff"      element={<ProtectedRoute allowedRoles={['super_admin']}><EmployeeManagement /></ProtectedRoute>} />
                    <Route path="admin/settings/employee"   element={<ProtectedRoute allowedRoles={['super_admin']}><EmployeeManagement /></ProtectedRoute>} />
                    <Route path="admin/settings/security"   element={<ProtectedRoute allowedRoles={['super_admin']}><SecuritySettings /></ProtectedRoute>} />
                    <Route path="admin/notifications"       element={<ProtectedRoute allowedRoles={['super_admin','sub_admin']}><NotificationSettings /></ProtectedRoute>} />
                    <Route path="admin/wa-templates"        element={<WhatsAppTemplates />} />
                    <Route path="admin/work-history"        element={<EmployeeWorkHistory />} />
                    <Route path="admin/daily-reports"       element={<ProtectedRoute allowedRoles={['super_admin','sub_admin','manager']}><AdminDailyReports /></ProtectedRoute>} />
                    <Route path="admin/performance"         element={<ProtectedRoute allowedRoles={['super_admin','sub_admin','manager']}><AdminPerformanceDashboard /></ProtectedRoute>} />
                    <Route path="admin/projects"            element={<ProjectManagement />} />
                    <Route path="admin/import-work-logs"    element={<ProtectedRoute allowedRoles={['super_admin']}><ImportWorkLogs /></ProtectedRoute>} />
                    <Route path="admin/import-leads"        element={<ProtectedRoute allowedRoles={['super_admin','sub_admin']}><ImportLeads /></ProtectedRoute>} />
                    <Route path="clear-cache"               element={<ProtectedRoute allowedRoles={['super_admin']}><ClearCacheUtility /></ProtectedRoute>} />
                    <Route path="admin/cms"                 element={<ContentManagementDashboard />} />
                    <Route path="admin/cms/homepage"        element={<HomepageSettings />} />
                    <Route path="admin/cms/projects"        element={<ProjectPagesEditor />} />
                    <Route path="admin/cms/navigation"      element={<NavigationMenuEditor />} />
                    <Route path="admin/cms/promotion-materials" element={<PromotionMaterialsManager />} />
                    <Route path="admin/cms/project-documents"   element={<ProjectDocumentsPage />} />
                    <Route path="homepage-content-editor"   element={<ProtectedRoute allowedRoles={['super_admin']}><HomepageContentEditor /></ProtectedRoute>} />
                    <Route path="developer-console"         element={<ProtectedRoute allowedRoles={['super_admin']}><DeveloperConsole /></ProtectedRoute>} />
                    <Route path="admin/staff-management"    element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><StaffManagementSubAdmin /></ProtectedRoute>} />
                    <Route path="admin/staff-performance"   element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><StaffPerformanceSubAdmin /></ProtectedRoute>} />
                    <Route path="admin/revenue-analytics"   element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><RevenueAnalytics /></ProtectedRoute>} />
                    <Route path="admin/call-analytics"      element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><CallAnalytics /></ProtectedRoute>} />
                    <Route path="admin/booking-analytics"   element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><BookingAnalytics /></ProtectedRoute>} />
                    <Route path="admin/employee-intelligence" element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><EmployeeIntelligence /></ProtectedRoute>} />
                    <Route path="admin/employee-leads" element={<ProtectedRoute allowedRoles={['sub_admin','super_admin']}><AdminEmployeeLeads /></ProtectedRoute>} />

                    {/* ✅ RE-ASSIGN LEADS — Admin path */}
                    <Route path="admin/reassign-leads" element={
                      <ProtectedRoute allowedRoles={['super_admin','sub_admin','manager']}>
                        <ReassignLeads />
                      </ProtectedRoute>
                    } />

                    {/* ✅ RE-ASSIGN LEADS — Employee/Sales path (sidebar link) */}
                    <Route path="sales/reassign-leads" element={<ReassignLeads />} />

                    {/* HR Module */}
                    <Route path="admin/hr/dashboard"  element={<ProtectedRoute allowedRoles={['super_admin','sub_admin']}><HRDashboard /></ProtectedRoute>} />
                    <Route path="admin/hr/employees"  element={<ProtectedRoute allowedRoles={['super_admin']}><HREmployeeMaster /></ProtectedRoute>} />
                    <Route path="admin/hr/attendance" element={<ProtectedRoute allowedRoles={['super_admin']}><HRAttendance /></ProtectedRoute>} />
                    <Route path="admin/hr/payroll"    element={<ProtectedRoute allowedRoles={['super_admin']}><HRPayroll /></ProtectedRoute>} />
                    <Route path="admin/hr/documents"  element={<ProtectedRoute allowedRoles={['super_admin']}><HRDocuments /></ProtectedRoute>} />
                    <Route path="hr/dashboard"  element={<ProtectedRoute allowedRoles={['hr_manager','super_admin']}><HRDashboard /></ProtectedRoute>} />
                    <Route path="hr/employees"  element={<ProtectedRoute allowedRoles={['hr_manager','super_admin']}><HREmployeeMaster /></ProtectedRoute>} />
                    <Route path="hr/attendance" element={<ProtectedRoute allowedRoles={['hr_manager','super_admin']}><HRAttendance /></ProtectedRoute>} />
                    <Route path="hr/payroll"    element={<ProtectedRoute allowedRoles={['hr_manager','super_admin']}><HRPayroll /></ProtectedRoute>} />
                    <Route path="hr/documents"  element={<ProtectedRoute allowedRoles={['hr_manager','super_admin']}><HRDocuments /></ProtectedRoute>} />

                    {/* ✅ ATTENDANCE MODULE */}
                    <Route path="sales/attendance" element={<Attendance />} />
                    <Route path="admin/attendance" element={
                      <ProtectedRoute allowedRoles={['super_admin','sub_admin','hr_manager']}>
                        <AttendanceAdmin />
                      </ProtectedRoute>
                    } />

                    {/* ✅ EMPLOYEE ROUTES — Call CRM is the home */}
                    <Route path="sales/crm"           element={<EmployeeCRMHome />} />
                    <Route path="sales/dashboard"     element={<EmployeeLanding />} />
                    <Route path="sales/my-leads"      element={<MyLeads />} />
                    <Route path="sales/lead/:id"      element={<LeadDetail />} />
                    <Route path="sales/edit-lead/:id" element={<EditLead />} />
                    <Route path="sales/lead-search"   element={<LeadSearch />} />
                    <Route path="sales/smart-guidance" element={<SmartGuidance />} />
                    <Route path="sales/daily-calling" element={<DailyCalling />} />
                    <Route path="sales/site-visits"   element={<SiteVisits />} />
                    <Route path="sales/bookings"      element={<Bookings />} />
                    <Route path="sales/tasks"         element={<Tasks />} />
                    <Route path="sales/add-lead"            element={<EmployeeAddLead />} />
                    <Route path="sales/my-submitted-leads"  element={<EmployeeSubmittedLeads />} />
                    <Route path="sales/eod-reports"   element={<EODReports />} />
                    <Route path="sales/tools"         element={user?.role === 'super_admin' ? <PromotionMaterialsManager /> : <PromotionMaterialsViewer />} />
                    <Route path="sales/performance"   element={<SalesExecutivePerformance />} />
                    <Route path="sales/daily-log"     element={<DailyWorkLog />} />

                    {/* Mobile-specific routes */}
                    <Route path="lead/:leadId"        element={<MobileLeadDetails />} />
                    <Route path="lead/:leadId/update" element={<UpdateLeadStatus />} />
                    <Route path="lead/new"            element={<CreateManualLead />} />

                    {/* Profile (all roles) */}
                    <Route path="profile" element={<CRMProfile />} />
                  </Routes>
                </CRMLayout>
              )}
            </ProtectedRoute>
          } />
        </Routes>
        {isMobile && user && <MobileBottomNav />}
      </>
    );
  }

  return (
    <>
      <Header onBookSiteVisit={onBookSiteVisit} />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<HomePage onBookSiteVisit={onBookSiteVisit} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/projects" element={<ProjectsListingPage />} />
          <Route path="/projects/:slug" element={<ProjectDetailPage />} />
          <Route path="/why-invest" element={<WhyInvestPage />} />
          <Route path="/contact" element={<ContactPage />} />
          {/* The site's own broker login authenticates against the paused
              Fanbe-CRM project and accepts an email address only, so a broker
              typing the ID on their card ("5048") could never get in. Brokers
              go to the portal that works instead — including anyone holding
              an old bookmark for this URL. */}
          <Route path="/broker/login" element={<BrokerPortalRedirect />} />
          <Route path="/broker/register" element={<BrokerRegisterPage />} />
          <Route path="/broker/portal" element={
            <BrokerProtectedRoute>
              <BrokerPayoutPortalPage />
            </BrokerProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  );
};

function App() {
  const [showSiteVisitModal, setShowSiteVisitModal] = useState(false);
  // Booking social-proof toast is a public-marketing nudge — suppress it
  // on /crm/* so employees don't see "X just booked!" pop-ups while they
  // are working their lead list.
  const { pathname } = useLocation();
  const isCRM = pathname.startsWith('/crm');
  // Telecaller-shared landing pages must NOT show the head-office WhatsApp
  // bubble — if the investor taps it the lead routes to admin and gets
  // snatched from the rep who shared the link.
  const isLanding = pathname === '/kunj-bihari';
  return (
    // Wraps everything so every WhatsApp CTA on the public site — link or
    // window.open, existing or added later — routes through lead capture.
    <WhatsAppLeadProvider>
      <ScrollToTop />
      <AppRoutes onBookSiteVisit={() => setShowSiteVisitModal(true)} />
      <SiteVisitModal
        isOpen={showSiteVisitModal}
        onClose={() => setShowSiteVisitModal(false)}
      />
      {!isLanding && <FloatingWhatsAppButton />}
      {!isCRM && !isLanding && <SocialProofToast />}
      <Toaster />
    </WhatsAppLeadProvider>
  );
}

export default App;
