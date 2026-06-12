const DashboardLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-[#0b1020] text-white flex">

      {/* Sidebar */}
      <aside className="w-[260px] bg-[#111827] border-r border-gray-800 p-6">
        
        <h1 className="text-3xl font-bold text-cyan-400 mb-10">
          CyberAwareX
        </h1>

        <nav className="space-y-4">

          <a
            href="/dashboard"
            className="block bg-cyan-500 text-black px-4 py-3 rounded-xl font-semibold"
          >
            Dashboard
          </a>

          <a
            href="#"
            className="block hover:bg-gray-800 px-4 py-3 rounded-xl"
          >
            Campaigns
          </a>

          <a
            href="#"
            className="block hover:bg-gray-800 px-4 py-3 rounded-xl"
          >
            Training
          </a>

          <a
            href="#"
            className="block hover:bg-gray-800 px-4 py-3 rounded-xl"
          >
            Analytics
          </a>

          <a
            href="#"
            className="block hover:bg-gray-800 px-4 py-3 rounded-xl"
          >
            Users
          </a>

          <a
            href="#"
            className="block hover:bg-gray-800 px-4 py-3 rounded-xl"
          >
            Settings
          </a>

        </nav>

      </aside>

      {/* Main Content */}
      <main className="flex-1 p-10">
        {children}
      </main>

    </div>
  )
}

export default DashboardLayout
