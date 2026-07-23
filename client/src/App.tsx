import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Login from "./pages/Login";
import Register from "./pages/Register";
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


function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Login} />
      <Route path={"/register"} component={Register} />
      <Route path={"/student"} component={StudentDashboard} />
      <Route path={"/student/submit"} component={SubmissionPortal} />
      <Route path={"/student/tracking"} component={SubmissionTracking} />
      <Route path={"/student/results"} component={Results} />
      <Route path={"/student/results-database"} component={ResultsDatabase} />
      <Route path={"/faculty"} component={FacultyOverview} />
      <Route path={"/faculty/review"} component={ReviewScreen} />
      <Route path={"/faculty/rubrics"} component={RubricConfig} />
      <Route path={"/faculty/analytics"} component={Analytics} />
      <Route path={"/admin"} component={ExamManagement} />
      <Route path={"/admin/audit"} component={AuditLog} />
      <Route path={"/admin/room-assignments"} component={RoomAssignments} />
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
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
