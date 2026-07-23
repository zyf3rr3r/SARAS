/** Registration page — 2-step student registration based on SMCC's pre-made
 * room assignment model. Step 1: Student ID lookup + email. Step 2: password
 * setup with assignment details. Step 3: confirmation. */
import ConfirmationPage from "@/components/registration/ConfirmationPage";
import Step1Lookup from "@/components/registration/Step1Lookup";
import Step2Password from "@/components/registration/Step2Password";
import { useRegistration } from "@/hooks/useRegistration";
import { SMCC_LOGO } from "@/lib/mockData";
import { useLocation } from "wouter";

export default function Register() {
  const [, navigate] = useLocation();
  const reg = useRegistration();

  const stepTitles: Record<number, { title: string; subtitle: string }> = {
    1: { title: "Create your SARAS account", subtitle: "Enter your Student ID to find your exam room assignment." },
    2: { title: "Set your password", subtitle: "Secure your account so you can sign in on exam day." },
    3: { title: "", subtitle: "" },
  };

  const progress = reg.step === 1 ? 50 : 100;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F7FB] px-4 py-8 md:px-6">
      <div className="w-full max-w-[500px]">
        {/* Brand header */}
        <div className="mb-6 flex flex-col items-center">
          <img src={SMCC_LOGO} alt="SMCC Seal" className="h-14 w-14 rounded-full bg-white object-contain p-0.5 shadow-sm" />
          <div className="mt-2 text-xl font-extrabold tracking-wide text-[#1E3576]">
            SARAS<span className="text-[#F5D000]">.</span>
          </div>
          <div className="text-[11px] text-[#667085]">Skill-Based Automated Revalida Assessment System</div>
        </div>

        {/* Card */}
        <div className="rounded-xl border border-[#E4E7EE] bg-white p-4 shadow-sm sm:p-8">
          {reg.step < 3 && (
            <>
              {/* Progress indicator */}
              <div className="mb-6">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#2A4AA8]">Step {reg.step} of 2</span>
                  <span className="text-[#667085]">
                    {reg.step === 1 ? "Student Information" : "Password Setup"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4E7EE]">
                  <div
                    className="h-full rounded-full bg-[#2A4AA8] transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <h2 className="text-xl font-semibold text-[#1D2433]">{stepTitles[reg.step].title}</h2>
              <p className="mb-6 mt-1 text-sm text-[#667085]">{stepTitles[reg.step].subtitle}</p>
            </>
          )}

          {reg.step === 1 && (
            <Step1Lookup
              studentId={reg.data.studentId}
              email={reg.data.email}
              lookupError={reg.lookupError}
              onChangeStudentId={v => {
                reg.update("studentId", v);
                reg.setLookupError(null);
              }}
              onChangeEmail={v => reg.update("email", v)}
              onNext={() => reg.lookupAndProceed()}
              onCancel={() => navigate("/")}
            />
          )}

          {reg.step === 2 && reg.assignment && (
            <Step2Password
              assignment={reg.assignment}
              password={reg.data.password}
              confirmPassword={reg.data.confirmPassword}
              agreeTerms={reg.data.agreeTerms}
              onChangePassword={v => reg.update("password", v)}
              onChangeConfirmPassword={v => reg.update("confirmPassword", v)}
              onChangeAgreeTerms={v => reg.update("agreeTerms", v)}
              onCreateAccount={() => reg.createAccount()}
              onBack={reg.backToStep1}
            />
          )}

          {reg.step === 3 && reg.assignment && (
            <ConfirmationPage studentId={reg.data.studentId} email={reg.data.email} assignment={reg.assignment} />
          )}
        </div>

        {reg.step < 3 && (
          <p className="mt-5 text-center text-sm text-[#667085]">
            Already have an account?{" "}
            <button onClick={() => navigate("/")} className="font-medium text-[#2A4AA8] hover:underline">
              Sign in
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
