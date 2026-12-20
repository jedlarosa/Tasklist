import { useState } from 'react';
import Sidebar from '../Components/Sidebar';
import Overlay from '../Components/Overlay';
import Header from '../Components/Header';
import GlobalTimerBar from '../Components/Tasks/GlobalTimerBar';

export default function AuthenticatedLayout({ children }) {
  const [sidebarToggle, setSidebarToggle] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8fafc] dark:bg-[#090d16]">
      <Sidebar sidebarToggle={sidebarToggle} onCloseMobile={() => setSidebarToggle(false)} />

      <div className="relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
        <Overlay sidebarToggle={sidebarToggle} onClose={() => setSidebarToggle(false)} />

        <Header
          sidebarToggle={sidebarToggle}
          onToggleSidebar={() => setSidebarToggle((value) => !value)}
        />

        <GlobalTimerBar />

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
