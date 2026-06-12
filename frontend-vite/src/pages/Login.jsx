import { useNavigate } from "react-router-dom";

function Login() {

  const navigate = useNavigate();

  const handleLogin = () => {

    // Fake token
    localStorage.setItem("token", "cyberawarex-token");

    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#020817] text-white flex items-center justify-center">

      <div className="bg-[#0f172a] p-10 rounded-2xl border border-cyan-500/20 w-[400px]">

        <h1 className="text-4xl font-bold text-cyan-400 mb-8 text-center">
          CyberAwareX
        </h1>

        <input
          type="email"
          placeholder="Email"
          className="w-full p-4 rounded-lg bg-[#111827] border border-gray-700 mb-4 outline-none focus:border-cyan-400"
        />

        <input
          type="password"
          placeholder="Password"
          className="w-full p-4 rounded-lg bg-[#111827] border border-gray-700 mb-6 outline-none focus:border-cyan-400"
        />

        <button
          onClick={handleLogin}
          className="w-full bg-cyan-500 hover:bg-cyan-400 transition-all text-black font-bold py-4 rounded-lg"
        >
          Login
        </button>

      </div>

    </div>
  );
}

export default Login;
