import { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/useAuthStore';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import PrivateRoute from './components/auth/PrivateRoute';
import LoadingSpinner from './components/common/LoadingSpinner';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const Profile = lazy(() => import('./pages/user/Profile'));
const MySkills = lazy(() => import('./pages/user/MySkills'));
const MyBookings = lazy(() => import('./pages/user/MyBookings'));
const MyCredits = lazy(() => import('./pages/user/MyCredits'));
const SkillsBrowse = lazy(() => import('./pages/skills/SkillsBrowse'));
const SkillDetail = lazy(() => import('./pages/skills/SkillDetail'));
const RequestsBrowse = lazy(() => import('./pages/skills/RequestsBrowse'));
const RequestDetail = lazy(() => import('./pages/skills/RequestDetail'));
const CreateRequest = lazy(() => import('./pages/skills/CreateRequest'));
const Matching = lazy(() => import('./pages/matching/Matching'));
const BookingDetail = lazy(() => import('./pages/bookings/BookingDetail'));
const VideoCall = lazy(() => import('./pages/video/VideoCall'));
const UserProfile = lazy(() => import('./pages/user/UserProfile'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  const { fetchCurrentUser, isAuthenticated, accessToken } = useAuthStore();

  useEffect(() => {
    if (accessToken && !isAuthenticated) {
      fetchCurrentUser();
    }
  }, [accessToken, isAuthenticated, fetchCurrentUser]);

  return (
    <div className="min-h-screen flex flex-col bg-secondary-50">
      <Navbar />
      <main className="flex-grow">
        <Suspense fallback={
          <div className="flex items-center justify-center min-h-screen">
            <LoadingSpinner size="xl" />
          </div>
        }>
          <Routes>
            <Route path="/" element={<Home />} />
            
            <Route path="/login" element={
              isAuthenticated ? <Navigate to="/" replace /> : <Login />
            } />
            <Route path="/register" element={
              isAuthenticated ? <Navigate to="/" replace /> : <Register />
            } />
            
            <Route path="/skills" element={<SkillsBrowse />} />
            <Route path="/skills/:skillId" element={<SkillDetail />} />
            
            <Route path="/requests" element={<RequestsBrowse />} />
            <Route path="/requests/create" element={
              <PrivateRoute>
                <CreateRequest />
              </PrivateRoute>
            } />
            <Route path="/requests/:requestId" element={<RequestDetail />} />
            
            <Route path="/users/:userId" element={<UserProfile />} />
            
            <Route path="/matching" element={
              <PrivateRoute>
                <Matching />
              </PrivateRoute>
            } />
            
            <Route path="/profile" element={
              <PrivateRoute>
                <Profile />
              </PrivateRoute>
            } />
            <Route path="/my-skills" element={
              <PrivateRoute>
                <MySkills />
              </PrivateRoute>
            } />
            <Route path="/my-bookings" element={
              <PrivateRoute>
                <MyBookings />
              </PrivateRoute>
            } />
            <Route path="/my-credits" element={
              <PrivateRoute>
                <MyCredits />
              </PrivateRoute>
            } />
            
            <Route path="/bookings/:bookingId" element={
              <PrivateRoute>
                <BookingDetail />
              </PrivateRoute>
            } />
            
            <Route path="/video-call/:roomId" element={
              <PrivateRoute>
                <VideoCall />
              </PrivateRoute>
            } />
            
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

export default App;
