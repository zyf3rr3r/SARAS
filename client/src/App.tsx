import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import MobileTables from "@/components/saras/MobileTables";
import SarasLogo from "@/components/saras/SarasLogo";
import { Route, Switch, Redirect, useLocation } from "wouter";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { lazy, Suspense, useEffect } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider, useAuth, type BooleanCapabilityKey } from "./contexts/AuthContext";
import Login from "./pages/LoginRedesign";
import { SchoolYearProvider } from "./contexts/SchoolYearContext";

const NotFound = lazy(() => import("./pages/NotFound"));
const Register = lazy(() => import("./pages/RegisterRedesign"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const StudentDashboard = lazy(() => import("./pages/student/Dashboard"));
const SubmissionPortal = lazy(() => import("./pages/student/Submit"));
const SubmissionTracking = lazy(() => import("./pages/student/Tracking"));
const Results = lazy(() => import("./pages/student/Results"));
const ResultsDatabase = lazy(() => import("./pages/student/ResultsDatabase"));
const FacultyOverview = lazy(() => import("./pages/faculty/Overview"));
const ReviewScreen = lazy(() => import("./pages/faculty/Review"));
const RubricConfig = lazy(() => import("./pages/faculty/Rubrics"));
const Analytics = lazy(() => import("./pages/faculty/Analytics"));
const ExamManagement = lazy(() => import("./pages/admin/Exams"));
const AuditLog = lazy(() => import("./pages/admin/Audit"));
const RoomAssignments = lazy(() => import("./pages/admin/RoomAssignments"));
const ProctorRoster = lazy(() => import("./pages/proctor/Roster"));

function LoadingPage() {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <SarasLogo size={48} alt="" className="mb-4 motion-safe:animate-pulse" />
        <p className="text-gray-600">Loading SARAS...</p>
      </div>
    </div>
  );
}

/**
 * ProtectedRoute — redirects to login if user is not authenticated.
 */
const ProtectedRoute: React.FC<{
  component: React.ComponentType;
  roles?: string[];
  capability?: BooleanCapabilityKey;
}> = ({ component: Component, roles, capability }) => {
  const { isAuthenticated, isLoading, hasRole, can } = useAuth();
  if (isLoading) return <LoadingPage />;
  if (!isAuthenticated) return <Redirect to="/" />;
  const roleAllowed = roles ? hasRole(roles) : true;
  const capabilityAllowed = capability ? can(capability) : false;
  if (!roleAllowed && !capabilityAllowed) return <Redirect to="/" />;
  return <Component />;
};

function Router() {
  const [location] = useLocation();
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Sign in", "/register": "Create account", "/forgot-password": "Forgot password",
      "/reset-password": "Reset password", "/student": "Student dashboard",
      "/student/submit": "Submit output", "/student/tracking": "Submission tracking",
      "/student/results": "Results and feedback", "/student/results-database": "Database result",
      "/proctor": "Proctor overview", "/proctor/roster": "Proctor roster",
      "/proctor/review": "Review queue", "/proctor/rubrics": "Rubric configuration",
      "/proctor/analytics": "Analytics and reports", "/admin": "Exam management",
      "/admin/analytics": "Analytics and reports", "/admin/audit": "Audit log",
      "/admin/users": "User management", "/admin/room-assignments": "Room assignments",
    };
    const canonical = location.replace(/^\/faculty(?=\/|$)/, "/proctor");
    document.title = `${titles[canonical] ?? "Page not found"} | SARAS`;
  }, [location]);
  const isAnimatedAuthRoute =
    location === "/" ||
    location === "/register" ||
    location === "/forgot-password";
  const direction = location === "/" ? -1 : 1;

  const routes = (frozenLocation?: string) => (
    <Switch location={frozenLocation}>
      <Route path={"/"} component={Login} />
      <Route path={"/register"} component={Register} />
      <Route path={"/forgot-password"} component={ForgotPassword} />
      <Route path={"/reset-password"} component={ResetPassword} />
      <Route path={"/student"}>
        <ProtectedRoute component={StudentDashboard} roles={["student"]} />
      </Route>
      <Route path={"/student/submit"}>
        <ProtectedRoute component={SubmissionPortal} roles={["student"]} />
      </Route>
      <Route path={"/student/tracking"}>
        <ProtectedRoute component={SubmissionTracking} roles={["student"]} />
      </Route>
      <Route path={"/student/results"}>
        <ProtectedRoute component={Results} roles={["student"]} />
      </Route>
      <Route path={"/student/results-database"}>
        <ProtectedRoute component={ResultsDatabase} roles={["student"]} />
      </Route>
      <Route path={"/proctor"}>
        <ProtectedRoute component={FacultyOverview} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path={"/proctor/roster"}>
        <ProtectedRoute component={ProctorRoster} roles={["proctor", "edp", "admin"]} />
      </Route>
      <Route path={"/proctor/review"}>
        <ProtectedRoute component={ReviewScreen} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path={"/proctor/rubrics"}>
        <ProtectedRoute component={RubricConfig} roles={["proctor", "dean", "program_chair", "edp", "admin"]} />
      </Route>
      <Route path={"/proctor/analytics"}>
        <ProtectedRoute component={Analytics} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path="/faculty">
        <ProtectedRoute component={FacultyOverview} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path="/faculty/review">
        <ProtectedRoute component={ReviewScreen} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path="/faculty/rubrics">
        <ProtectedRoute component={RubricConfig} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path="/faculty/analytics">
        <ProtectedRoute component={Analytics} roles={["proctor", "dean", "program_chair"]} />
      </Route>
      <Route path={"/admin"}>
        <ProtectedRoute component={ExamManagement} roles={["edp", "admin"]} capability="can_manage_exams" />
      </Route>
      <Route path={"/admin/analytics"}>
        <ProtectedRoute component={Analytics} roles={["edp", "admin", "dean", "program_chair"]} />
      </Route>
      <Route path={"/admin/audit"}>
        <ProtectedRoute component={AuditLog} roles={["edp", "admin", "dean", "program_chair"]} />
      </Route>
      <Route path={"/admin/users"}>
        <ProtectedRoute component={AdminUsers} roles={["edp", "admin"]} />
      </Route>
      <Route path={"/admin/room-assignments"}>
        <ProtectedRoute
          component={RoomAssignments}
          roles={["edp", "admin"]}
          capability="can_manage_rosters"
        />
      </Route>
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );

  if (!isAnimatedAuthRoute) return routes();

  return (
    <div className="min-h-screen overflow-hidden bg-[#F6F7FB]">
      <AnimatePresence mode="wait" initial custom={direction}>
        <motion.main
          key={location}
          initial="enter"
          animate="center"
          exit="exit"
          variants={{
            enter: (travelDirection: number) => ({
              opacity: 0,
              x: reduceMotion ? 0 : travelDirection * 72,
              scale: reduceMotion ? 1 : 0.992,
            }),
            center: { opacity: 1, x: 0, scale: 1 },
            exit: (travelDirection: number) => ({
              opacity: 0,
              x: reduceMotion ? 0 : travelDirection * -56,
              scale: reduceMotion ? 1 : 0.992,
            }),
          }}
          transition={{
            duration: reduceMotion ? 0.12 : 0.32,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {routes(location)}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <AuthProvider>
          <SchoolYearProvider>
            <TooltipProvider>
              <Toaster />
              <MobileTables />
              <Suspense fallback={<LoadingPage />}>
                <Router />
              </Suspense>
            </TooltipProvider>
          </SchoolYearProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
