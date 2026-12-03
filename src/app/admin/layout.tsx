import { ToastContainer } from "react-toastify";
import "@/components/admin/admin.css";

export const metadata = {
  title: "Admin | Euro Bangla Travels",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="eb-admin">
      {children}
      <ToastContainer position="top-right" autoClose={2500} hideProgressBar />
    </div>
  );
}
