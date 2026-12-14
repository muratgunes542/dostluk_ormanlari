import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ScienceProvider } from './context/ScienceContext';
import { DemoBanner } from './components/common/DemoBanner';
import { NetworkStatusBanner } from './components/common/NetworkStatusBanner';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';

import { LoginPage } from './pages/auth/LoginPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { DayResearchFlow } from './pages/student/DayResearchFlow';
import { StudentReportPage } from './pages/student/StudentReportPage';
import { CertificatePage } from './pages/student/CertificatePage';
import { StudentResearchHistoryPage } from './pages/student/StudentResearchHistoryPage';
import { ScientificMapPage } from './pages/map/ScientificMapPage';
import { SisterSchoolsPage } from './pages/sister/SisterSchoolsPage';
import { NatureJournal } from './pages/student/NatureJournal';
import { QuestionPoolPage } from './pages/student/QuestionPoolPage';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { TeacherMonitoringPage } from './pages/teacher/TeacherMonitoringPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminDataExportPage } from './pages/admin/AdminDataExportPage';
import { AdminDemoPage } from './pages/admin/AdminDemoPage';
import { AdminManagementPage } from './pages/admin/AdminManagementPage';
import { TeacherActivitiesPage } from './pages/teacher/TeacherActivitiesPage';
import { TeacherStudentsPage } from './pages/teacher/TeacherStudentsPage';
import { StudentReflectionForm } from './components/forms/StudentReflectionForm';
import { NatureObservationForm } from './components/forms/NatureObservationForm';
import { InstructorObservationForm } from './components/forms/InstructorObservationForm';
import { RubricEvaluationForm } from './components/forms/RubricEvaluationForm';

export function App() {
  return (
    <AuthProvider>
      <ScienceProvider>
        <Router>
          <div className="min-h-screen flex flex-col bg-[#f8fafa] text-slate-800">

            {/* Top Mandatory DEMO Banner Alert */}
            <DemoBanner dataStatus="DEMO" />

            {/* Offline Network Status Banner */}
            <NetworkStatusBanner />

            {/* Header Navigation */}
            <Navbar />

            {/* Main Content Area */}
            <main className="flex-grow">
              <Routes>
                <Route path="/" element={<Navigate to="/student" replace />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/flow/:activityId" element={<DayResearchFlow />} />
                <Route path="/student/report" element={<StudentReportPage />} />
                <Route path="/student/certificate" element={<CertificatePage />} />
                <Route path="/student/history" element={<StudentResearchHistoryPage />} />
                <Route path="/student/reflection" element={<StudentReflectionForm />} />
                <Route path="/student/observation" element={<NatureObservationForm />} />
                <Route path="/map" element={<ScientificMapPage />} />
                <Route path="/sister-schools" element={<SisterSchoolsPage />} />
                <Route path="/journal" element={<NatureJournal />} />
                <Route path="/questions" element={<QuestionPoolPage />} />
                <Route path="/teacher" element={<TeacherDashboard />} />
                <Route path="/teacher/activities" element={<TeacherActivitiesPage />} />
                <Route path="/teacher/students" element={<TeacherStudentsPage />} />
                <Route path="/teacher/monitoring" element={<TeacherMonitoringPage />} />
                <Route path="/teacher/observation-form" element={<InstructorObservationForm />} />
                <Route path="/teacher/rubric-form" element={<RubricEvaluationForm />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/manage" element={<AdminManagementPage />} />
                <Route path="/admin/demo" element={<AdminDemoPage />} />
                <Route path="/admin/research-monitoring" element={<TeacherMonitoringPage />} />
                <Route path="/admin/export" element={<AdminDataExportPage />} />
                <Route path="*" element={<Navigate to="/student" replace />} />
              </Routes>
            </main>

            {/* Footer */}
            <Footer />

          </div>
        </Router>
      </ScienceProvider>
    </AuthProvider>
  );
}

export default App;
