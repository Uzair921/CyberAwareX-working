import { useNavigate } from "react-router-dom";

function Dashboard() {

  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[#020817] text-white">

      {/* Navbar */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-cyan-500/20">

        <h1 className="text-3xl font-bold text-cyan-400">
          CyberAwareX
        </h1>

        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-400 px-5 py-2 rounded-lg font-semibold"
        >
          Logout
        </button>

      </div>

      {/* Content */}
      <div className="p-10">

        <h2 className="text-5xl font-bold mb-6">
          Security Dashboard
        </h2>

        <p className="text-gray-400 text-lg">
          Welcome to CyberAwareX AI Security Awareness Platform.
        </p>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">

          <div className="bg-[#0f172a] border border-cyan-500/20 rounded-xl p-6">
            <h3 className="text-cyan-400 text-xl font-bold mb-2">
              Users
            </h3>
            <p className="text-4xl font-bold">245</p>
          </div>

          <div className="bg-[#0f172a] border border-cyan-500/20 rounded-xl p-6">
            <h3 className="text-cyan-400 text-xl font-bold mb-2">
              Campaigns
            </h3>
            <p className="text-4xl font-bold">18</p>
          </div>

          <div className="bg-[#0f172a] border border-cyan-500/20 rounded-xl p-6">
            <h3 className="text-cyan-400 text-xl font-bold mb-2">
              Risk Score
            </h3>
            <p className="text-4xl font-bold text-red-400">
              Medium
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}

export default Dashboard;
