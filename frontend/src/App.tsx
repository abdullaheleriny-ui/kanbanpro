import { useEffect } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from './store';
import ToastContainer from './components/ToastContainer';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import JoinPage from './pages/JoinPage';
import BoardsPage from './pages/BoardsPage';
import BoardViewPage from './pages/BoardViewPage';
import BoardSettingsPage from './pages/BoardSettingsPage';
import WorkspaceSettingsPage from './pages/WorkspaceSettingsPage';
import PortalPage from './pages/PortalPage';
import PortalBoardView from './pages/PortalBoardView';
import AppLayout from './components/AppLayout';

function ProtectedRoute() {
  const { token, loadFromStorage } = useAuthStore();
  useEffect(() => { loadFromStorage(); }, []);
  if (!token) return <Navigate to="/login" />;
  return <Outlet />;
}

export default function App() {
  useEffect(() => {
    document.title = 'FlowSync';
  }, []);

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<Navigate to="/boards" />} />
        <Route path="/join/:token" element={<JoinPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/boards" element={<BoardsPage />} />
            <Route path="/boards/:boardId" element={<BoardViewPage />} />
            <Route path="/boards/:boardId/settings" element={<BoardSettingsPage />} />
            <Route path="/portal" element={<PortalPage />} />
            <Route path="/portal/boards/:boardId" element={<PortalBoardView />} />
            <Route path="/workspaces/:workspaceId/settings" element={<WorkspaceSettingsPage />} />
            <Route path="/workspaces/:workspaceId/members" element={<WorkspaceSettingsPage />} />
          </Route>
        </Route>
      </Routes>
      <ToastContainer />
    </>
  );
}
