import React from 'react';
import MessageCenter from '../../MessageCenter';
import LandingPageAdminEditor from '../../LandingPageAdminEditor';
import { Dashboard } from '../features/Dashboard/FeatureView';
import { Lessons } from '../features/Lessons/FeatureView';
import { Exams } from '../features/Exams/FeatureView';
import { Results } from '../features/Results/FeatureView';
import { ManageComments } from '../features/ManageComments/FeatureView';
import { ManageUsers } from '../features/ManageUsers/FeatureView';
import { AdminStats } from '../features/Dashboard/FeatureView';
import {
  LandingPage,
  PublicContentPreviewPage,
  TopStudentsPage,
  LoginForm,
  RegisterForm,
  ForgotPasswordForm,
  Codes,
  ManageLessons,
  ManageExams,
  ManageCodes,
  TeacherProfile,
  Account,
  ContactPage,
  SettingsPage,
  SettingsProfileDetailsPage,
  SettingsSecurityPage,
  SettingsContactLinksPage,
  SettingsBrandingPage,
  SettingsCertificatesPage,
  SettingsTermsPage,
  SettingsStudentReviewsPage,
  SettingsContactMessagesPage,
  ManageSupervisors,
} from '../features/OtherViews/FeatureView';

type AppRoutesProps = {
  user: any;
  activeTab: string;
  currentTabAllowed: boolean;
  searchQuery: string;
  navigateTo: (tab: string) => void;
  setWatchingLesson: (lesson: any) => void;
  setTakingExamId: (id: number | null) => void;
  startExam: (id: number | null) => void;
  authMode: 'none' | 'login' | 'register' | 'forgot-password';
  setAuthMode: (mode: 'none' | 'login' | 'register' | 'forgot-password') => void;
  handleAuthSuccess: (token: string, user: any) => void;
};

const UnauthorizedPanel = ({ title = 'غير مصرح' }: { title?: string }) => (
  <div className="rounded-[2rem] border border-amber-400/20 bg-amber-500/10 p-8 text-center shadow-xl backdrop-blur-xl">
    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-amber-200">
      <span className="text-3xl">⚠️</span>
    </div>
    <h3 className="text-2xl font-black text-white">{title}</h3>
    <p className="mt-3 text-sm font-bold leading-7 text-slate-200">ليس لديك صلاحية للوصول إلى هذا القسم. اطلب من الأدمن تعديل الدور أو الصلاحيات الخاصة بك.</p>
  </div>
);

export const AppRoutes = ({ user, activeTab, currentTabAllowed, searchQuery, navigateTo, setWatchingLesson, setTakingExamId, startExam, authMode, setAuthMode, handleAuthSuccess }: AppRoutesProps) => {
  if (!currentTabAllowed) {
    return <UnauthorizedPanel />;
  }

  switch (activeTab) {
    case 'dashboard':
      return <Dashboard onWatch={setWatchingLesson} onNavigate={navigateTo} onTakeExam={startExam} />;
    case 'lessons':
      return <Lessons onWatch={setWatchingLesson} onTakeExam={setTakingExamId} searchQuery={searchQuery} />;
    case 'exams':
      return <Exams onTakeExam={setTakingExamId} searchQuery={searchQuery} />;
    case 'results':
      return <Results />;
    case 'codes':
      return <Codes />;
    case 'teacher-profile':
      return <TeacherProfile onNavigate={navigateTo} />;
    case 'account':
      return <Account onNavigate={navigateTo} />;
    case 'contact':
      return <ContactPage />;
    case 'settings':
      return <SettingsPage onNavigate={navigateTo} />;
    case 'settings-profile':
      return <SettingsProfileDetailsPage onBack={() => navigateTo('settings')} />;
    case 'settings-security':
      return <SettingsSecurityPage onBack={() => navigateTo('settings')} />;
    case 'settings-contact':
      return <SettingsContactLinksPage onBack={() => navigateTo('settings')} />;
    case 'settings-branding':
      return <SettingsBrandingPage onBack={() => navigateTo('settings')} />;
    case 'settings-certificates':
      return <SettingsCertificatesPage onBack={() => navigateTo('settings')} />;
    case 'settings-terms':
      return <SettingsTermsPage onBack={() => navigateTo('settings')} />;
    case 'settings-student-reviews':
      return <SettingsStudentReviewsPage onBack={() => navigateTo('settings')} />;
    case 'settings-contact-messages':
      return <SettingsContactMessagesPage onBack={() => navigateTo('settings')} />;
    case 'landing-page-editor':
    case 'landing-page-editor-overview':
    case 'landing-page-editor-identity':
    case 'landing-page-editor-hero':
    case 'landing-page-editor-features':
    case 'landing-page-editor-courses':
    case 'landing-page-editor-lessons':
    case 'landing-page-editor-students':
    case 'landing-page-editor-testimonials':
    case 'landing-page-editor-preview':
    case 'landing-page-editor-contact-footer':
      return (
        <LandingPageAdminEditor
          initialSection={activeTab === 'landing-page-editor' ? 'overview' : activeTab.replace('landing-page-editor-', '')}
          onBack={() => navigateTo('settings')}
          onNavigateSection={(section) => navigateTo(section === 'overview' ? 'landing-page-editor' : `landing-page-editor-${section}`)}
        />
      );
    case 'top-students':
      return <TopStudentsPage />;
    case 'messages':
      return <MessageCenter />;
    case 'admin-stats':
      return <AdminStats onNavigate={navigateTo} />;
    case 'manage-lessons':
      return <ManageLessons searchQuery={searchQuery} />;
    case 'manage-exams':
      return <ManageExams searchQuery={searchQuery} />;
    case 'exam-reports':
      return <ManageExams searchQuery={searchQuery} />;
    case 'manage-codes':
      return <ManageCodes />;
    case 'manage-comments':
      return <ManageComments searchQuery={searchQuery} />;
    case 'manage-users':
      return <ManageUsers searchQuery={searchQuery} />;
    case 'manage-supervisors':
      return <ManageSupervisors />;
    default:
      return (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <span className="text-6xl">⚙️</span>
          <p className="text-xl font-bold mt-4">هذا القسم قيد التطوير حالياً</p>
        </div>
      );
  }
};
