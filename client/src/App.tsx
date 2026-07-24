import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminUsers from "./pages/admin/Users";
import StudentDashboard from "./pages/student/Dashboard";
import SubmissionPortal from "./pages/student/Submit";
import SubmissionTracking from "./pages/student/Tracking";
import Results from "./pages/student/Results";
import ResultsDatabase from "./pages/student/ResultsDatabase";
import FacultyOverview from "./pages/faculty/Overview";
import ReviewScreen from "./pages/faculty/Review";
import RubricConfig from "./pages/faculty/Rubrics";
import Analytics from "./pages/faculty/Analytics";
import ExamManagement from "./pages/admin/Exams";
import AuditLog from "./pages/admin/Audit";
import RoomAssignments from "./pages/admin/RoomAssignments";

/**
 * ProtectedRoute — redirects to login if user is not authenticated.
 */
const ProtectedRoute: React.FC<{
  component: React.ComponentType;
  roles?: string[];
}> = ({ component: Component, roles }) => {
  const { isAuthenticated, isLoading, hasRole } = useAuth();
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading SARAS...</p>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) return <Redirect to="/" />;
  if (roles && !hasRole(roles)) return <Redirect to="/" />;
  return <Component />;
};

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Login} />
      <Route path={"/register"} component={Register} />
      <Route path={"/forgot-password"} component={ForgotPassword} />
      <Route path={"/reset-password"} component={ResetPassword} />
      <Route path={"/student"}><ProtectedRoute component={StudentDashboard} roles={["student"]} /></Route>
      <Route path={"/student/submit"}><ProtectedRoute component={SubmissionPortal} roles={["student"]} /></Route>
      <Route path={"/student/tracking"}><ProtectedRoute component={SubmissionTracking} roles={["student"]} /></Route>
      <Route path={"/student/results"}><ProtectedRoute component={Results} roles={["student"]} /></Route>
      <Route path={"/student/results-database"}><ProtectedRoute component={ResultsDatabase} roles={["student"]} /></Route>
      <Route path={"/faculty"}><ProtectedRoute component={FacultyOverview} roles={["faculty","admin"]} /></Route>
      <Route path={"/faculty/review"}><ProtectedRoute component={ReviewScreen} roles={["faculty","admin"]} /></Route>
      <Route path={"/faculty/rubrics"}><ProtectedRoute component={RubricConfig} roles={["faculty","admin"]} /></Route>
      <Route path={"/faculty/analytics"}><ProtectedRoute component={Analytics} roles={["faculty","admin"]} /></Route>
      <Route path={"/admin"}><ProtectedRoute component={ExamManagement} roles={["admin"]} /></Route>
      <Route path={"/admin/audit"}><ProtectedRoute component={AuditLog} roles={["admin"]} /></Route>
      <Route path={"/admin/users"}><ProtectedRoute component={AdminUsers} roles={["admin"]} /></Route>
      <Route path={"/admin/room-assignments"}><ProtectedRoute component={RoomAssignments} roles={["admin","faculty"]} /></Route>
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
