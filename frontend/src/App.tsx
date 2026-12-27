import { lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout, RequireAuth } from "./components/Layout";
import { Home } from "./pages/public";

const named = (loader: () => Promise<any>, key: string) => lazy(() => loader().then((m) => ({ default: m[key] })));
const info = () => import("./pages/info"), auth = () => import("./pages/auth"), user = () => import("./pages/user"), admin = () => import("./pages/admin");
const SellLand = named(info, "SellLand"), LoanLand = named(info, "LoanLand"), HowItWorks = named(info, "HowItWorks"), About = named(info, "About");
const Contact = named(info, "Contact"), Privacy = named(info, "Privacy"), Terms = named(info, "Terms"), NotFound = named(info, "NotFound");
const AdminLogin = named(auth, "AdminLogin"), Login = named(auth, "Login"), Register = named(auth, "Register"), VerifyEmail = named(auth, "VerifyEmail"), Forgot = named(auth, "Forgot"), Reset = named(auth, "Reset");
const Dashboard = named(user, "Dashboard"), NewApplication = named(user, "NewApplication"), ApplicationDetail = named(user, "ApplicationDetail"), Profile = named(user, "Profile");
const AdminShell = named(admin, "AdminShell"), AdminOverview = named(admin, "AdminOverview"), AdminApplications = named(admin, "AdminApplications"), AdminApplication = named(admin, "AdminApplication");
const AdminSecurity = named(admin, "AdminSecurity"), AdminFollowUps = named(admin, "AdminFollowUps"), AdminReferrals = named(admin, "AdminReferrals"), AdminUsers = named(admin, "AdminUsers");

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="sell-land" element={<SellLand />} /><Route path="loan-against-land" element={<LoanLand />} />
        <Route path="how-it-works" element={<HowItWorks />} /><Route path="about" element={<About />} /><Route path="contact" element={<Contact />} />
        <Route path="privacy-policy" element={<Privacy />} /><Route path="terms" element={<Terms />} />
        <Route path="register" element={<Register />} /><Route path="login" element={<Login />} />
        <Route path="admin/login" element={<AdminLogin />} />
        <Route path="verify-email" element={<VerifyEmail />} /><Route path="forgot-password" element={<Forgot />} /><Route path="reset-password" element={<Reset />} />
        <Route element={<RequireAuth />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="dashboard/profile" element={<Profile />} />
          <Route path="dashboard/applications/new" element={<NewApplication />} />
          <Route path="dashboard/applications/:id" element={<ApplicationDetail />} />
        </Route>
        <Route element={<RequireAuth admin />}>
          <Route path="admin" element={<AdminShell />}>
            <Route index element={<AdminOverview />} /><Route path="applications" element={<AdminApplications />} />
            <Route path="applications/:id" element={<AdminApplication />} /><Route path="follow-ups" element={<AdminFollowUps />} />
            <Route path="security" element={<AdminSecurity />} /><Route path="referrals" element={<AdminReferrals />} /><Route path="users" element={<AdminUsers />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
